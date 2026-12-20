import {
  recountCommentScores,
  recountReportVotes,
} from '@/features/reports/votes/server/vote-counts'
import { TRUST_ACTIONS } from '@/lib/trust/config'
import { TrustService } from '@/lib/trust/service'
import { logAudit } from '@/server/services/audit.service'
import { AuditAction, AuditEntityType, TrustAction, type Prisma } from '@orm/client'

interface NullifyParams {
  userId: string
  adminUserId: string
  reason: string
  includeCommentVotes: boolean
  headers?: Headers | Record<string, string>
}

interface RestoreParams {
  userId: string
  adminUserId: string
  reason: string
  headers?: Headers | Record<string, string>
}

interface NullifyResult {
  handheldVotesNullified: number
  pcVotesNullified: number
  commentVotesNullified: number
  pcCommentVotesNullified: number
  listingsRecalculated: number
  commentsRecalculated: number
  trustAdjustments: number
}

interface RestoreResult {
  handheldVotesRestored: number
  pcVotesRestored: number
  commentVotesRestored: number
  pcCommentVotesRestored: number
  listingsRecalculated: number
  commentsRecalculated: number
  trustAdjustments: number
}

const BATCH_SIZE = 100

interface VoteIdentifier {
  id: string
}

interface NullifiableDelegate {
  updateMany: (args: {
    where: { id: { in: string[] } }
    data: { nullifiedAt: Date | null }
  }) => Promise<{ count: number }>
}

/** Serial within one table to keep connection-pool pressure bounded; callers run tables in parallel. */
async function batchUpdateNullifiedAt<T extends VoteIdentifier>(
  delegate: NullifiableDelegate,
  votes: readonly T[],
  nullifiedAt: Date | null,
): Promise<void> {
  for (let i = 0; i < votes.length; i += BATCH_SIZE) {
    const batch = votes.slice(i, i + BATCH_SIZE)
    await delegate.updateMany({
      where: { id: { in: batch.map((v) => v.id) } },
      data: { nullifiedAt },
    })
  }
}

export async function nullifyUserVotes(
  prisma: Prisma.TransactionClient,
  params: NullifyParams,
): Promise<NullifyResult> {
  const { userId, adminUserId, reason, includeCommentVotes, headers } = params

  const [handheldVotes, pcVotes, commentVotes, pcCommentVotes] = await Promise.all([
    prisma.vote.findMany({
      where: { userId, nullifiedAt: null },
      include: {
        listing: { select: { authorId: true } },
      },
    }),
    prisma.pcListingVote.findMany({
      where: { userId, nullifiedAt: null },
      include: {
        pcListing: { select: { authorId: true } },
      },
    }),
    includeCommentVotes
      ? prisma.commentVote.findMany({
          where: { userId, nullifiedAt: null },
          include: {
            comment: { select: { userId: true } },
          },
        })
      : Promise.resolve([]),
    includeCommentVotes
      ? prisma.pcListingCommentVote.findMany({
          where: { userId, nullifiedAt: null },
          include: {
            comment: { select: { userId: true } },
          },
        })
      : Promise.resolve([]),
  ])

  const totalVotes =
    handheldVotes.length + pcVotes.length + commentVotes.length + pcCommentVotes.length
  if (totalVotes === 0) {
    return {
      handheldVotesNullified: 0,
      pcVotesNullified: 0,
      commentVotesNullified: 0,
      pcCommentVotesNullified: 0,
      listingsRecalculated: 0,
      commentsRecalculated: 0,
      trustAdjustments: 0,
    }
  }

  const now = new Date()

  await Promise.all([
    batchUpdateNullifiedAt(prisma.vote, handheldVotes, now),
    batchUpdateNullifiedAt(prisma.pcListingVote, pcVotes, now),
    batchUpdateNullifiedAt(prisma.commentVote, commentVotes, now),
    batchUpdateNullifiedAt(prisma.pcListingCommentVote, pcCommentVotes, now),
  ])

  const handheldListingIds = new Set(handheldVotes.map((v) => v.listingId))
  const pcListingIds = new Set(pcVotes.map((v) => v.pcListingId))
  const handheldCommentIds = new Set(commentVotes.map((v) => v.commentId))
  const pcCommentIds = new Set(pcCommentVotes.map((v) => v.commentId))

  const [handheldRecalc, pcRecalc, commentRecalc, pcCommentRecalc] = await Promise.all([
    recountReportVotes(prisma, 'handheld', handheldListingIds),
    recountReportVotes(prisma, 'pc', pcListingIds),
    recountCommentScores(prisma, 'handheld', handheldCommentIds),
    recountCommentScores(prisma, 'pc', pcCommentIds),
  ])

  const trustAdjustments = new Map<string, number>()

  const addAdjustment = (targetUserId: string, amount: number) => {
    trustAdjustments.set(targetUserId, (trustAdjustments.get(targetUserId) ?? 0) + amount)
  }

  for (const vote of handheldVotes) {
    const voterAction = vote.value ? TrustAction.UPVOTE : TrustAction.DOWNVOTE
    addAdjustment(userId, -TRUST_ACTIONS[voterAction].weight)
    if (vote.listing.authorId && vote.listing.authorId !== userId) {
      const action = vote.value
        ? TrustAction.LISTING_RECEIVED_UPVOTE
        : TrustAction.LISTING_RECEIVED_DOWNVOTE
      addAdjustment(vote.listing.authorId, -TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of pcVotes) {
    const voterAction = vote.value ? TrustAction.UPVOTE : TrustAction.DOWNVOTE
    addAdjustment(userId, -TRUST_ACTIONS[voterAction].weight)
    if (vote.pcListing.authorId && vote.pcListing.authorId !== userId) {
      const action = vote.value
        ? TrustAction.LISTING_RECEIVED_UPVOTE
        : TrustAction.LISTING_RECEIVED_DOWNVOTE
      addAdjustment(vote.pcListing.authorId, -TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of commentVotes) {
    if (vote.comment.userId !== userId) {
      const action = vote.value
        ? TrustAction.COMMENT_RECEIVED_UPVOTE
        : TrustAction.COMMENT_RECEIVED_DOWNVOTE
      addAdjustment(vote.comment.userId, -TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of pcCommentVotes) {
    if (vote.comment.userId !== userId) {
      const action = vote.value
        ? TrustAction.COMMENT_RECEIVED_UPVOTE
        : TrustAction.COMMENT_RECEIVED_DOWNVOTE
      addAdjustment(vote.comment.userId, -TRUST_ACTIONS[action].weight)
    }
  }

  const trustService = TrustService.inTransaction(prisma)
  const trustAdjustmentCount = await trustService.applyBulkManualAdjustments({
    adjustments: trustAdjustments,
    reason: `Vote nullification: ${reason}`,
    adminUserId,
  })

  await logAudit(prisma, {
    actorId: adminUserId,
    action: AuditAction.NULLIFY_VOTES,
    entityType: AuditEntityType.VOTE,
    targetUserId: userId,
    metadata: {
      reason,
      handheldVotes: handheldVotes.length,
      pcVotes: pcVotes.length,
      commentVotes: commentVotes.length,
      pcCommentVotes: pcCommentVotes.length,
      listingsRecalculated: handheldRecalc + pcRecalc,
      commentsRecalculated: commentRecalc + pcCommentRecalc,
      trustAdjustments: trustAdjustmentCount,
    },
    headers,
  })

  return {
    handheldVotesNullified: handheldVotes.length,
    pcVotesNullified: pcVotes.length,
    commentVotesNullified: commentVotes.length,
    pcCommentVotesNullified: pcCommentVotes.length,
    listingsRecalculated: handheldRecalc + pcRecalc,
    commentsRecalculated: commentRecalc + pcCommentRecalc,
    trustAdjustments: trustAdjustmentCount,
  }
}

export async function restoreUserVotes(
  prisma: Prisma.TransactionClient,
  params: RestoreParams,
): Promise<RestoreResult> {
  const { userId, adminUserId, reason, headers } = params

  const [handheldVotes, pcVotes, commentVotes, pcCommentVotes] = await Promise.all([
    prisma.vote.findMany({
      where: { userId, nullifiedAt: { not: null } },
      include: {
        listing: { select: { authorId: true } },
      },
    }),
    prisma.pcListingVote.findMany({
      where: { userId, nullifiedAt: { not: null } },
      include: {
        pcListing: { select: { authorId: true } },
      },
    }),
    prisma.commentVote.findMany({
      where: { userId, nullifiedAt: { not: null } },
      include: {
        comment: { select: { userId: true } },
      },
    }),
    prisma.pcListingCommentVote.findMany({
      where: { userId, nullifiedAt: { not: null } },
      include: {
        comment: { select: { userId: true } },
      },
    }),
  ])

  const totalVotes =
    handheldVotes.length + pcVotes.length + commentVotes.length + pcCommentVotes.length
  if (totalVotes === 0) {
    return {
      handheldVotesRestored: 0,
      pcVotesRestored: 0,
      commentVotesRestored: 0,
      pcCommentVotesRestored: 0,
      listingsRecalculated: 0,
      commentsRecalculated: 0,
      trustAdjustments: 0,
    }
  }

  await Promise.all([
    batchUpdateNullifiedAt(prisma.vote, handheldVotes, null),
    batchUpdateNullifiedAt(prisma.pcListingVote, pcVotes, null),
    batchUpdateNullifiedAt(prisma.commentVote, commentVotes, null),
    batchUpdateNullifiedAt(prisma.pcListingCommentVote, pcCommentVotes, null),
  ])

  const handheldListingIds = new Set(handheldVotes.map((v) => v.listingId))
  const pcListingIds = new Set(pcVotes.map((v) => v.pcListingId))
  const handheldCommentIds = new Set(commentVotes.map((v) => v.commentId))
  const pcCommentIds = new Set(pcCommentVotes.map((v) => v.commentId))

  const [handheldRecalc, pcRecalc, commentRecalc, pcCommentRecalc] = await Promise.all([
    recountReportVotes(prisma, 'handheld', handheldListingIds),
    recountReportVotes(prisma, 'pc', pcListingIds),
    recountCommentScores(prisma, 'handheld', handheldCommentIds),
    recountCommentScores(prisma, 'pc', pcCommentIds),
  ])

  const trustAdjustments = new Map<string, number>()

  const addAdjustment = (targetUserId: string, amount: number) => {
    trustAdjustments.set(targetUserId, (trustAdjustments.get(targetUserId) ?? 0) + amount)
  }

  for (const vote of handheldVotes) {
    const voterAction = vote.value ? TrustAction.UPVOTE : TrustAction.DOWNVOTE
    addAdjustment(userId, TRUST_ACTIONS[voterAction].weight)
    if (vote.listing.authorId && vote.listing.authorId !== userId) {
      const action = vote.value
        ? TrustAction.LISTING_RECEIVED_UPVOTE
        : TrustAction.LISTING_RECEIVED_DOWNVOTE
      addAdjustment(vote.listing.authorId, TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of pcVotes) {
    const voterAction = vote.value ? TrustAction.UPVOTE : TrustAction.DOWNVOTE
    addAdjustment(userId, TRUST_ACTIONS[voterAction].weight)
    if (vote.pcListing.authorId && vote.pcListing.authorId !== userId) {
      const action = vote.value
        ? TrustAction.LISTING_RECEIVED_UPVOTE
        : TrustAction.LISTING_RECEIVED_DOWNVOTE
      addAdjustment(vote.pcListing.authorId, TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of commentVotes) {
    if (vote.comment.userId !== userId) {
      const action = vote.value
        ? TrustAction.COMMENT_RECEIVED_UPVOTE
        : TrustAction.COMMENT_RECEIVED_DOWNVOTE
      addAdjustment(vote.comment.userId, TRUST_ACTIONS[action].weight)
    }
  }

  for (const vote of pcCommentVotes) {
    if (vote.comment.userId !== userId) {
      const action = vote.value
        ? TrustAction.COMMENT_RECEIVED_UPVOTE
        : TrustAction.COMMENT_RECEIVED_DOWNVOTE
      addAdjustment(vote.comment.userId, TRUST_ACTIONS[action].weight)
    }
  }

  const trustService = TrustService.inTransaction(prisma)
  const trustAdjustmentCount = await trustService.applyBulkManualAdjustments({
    adjustments: trustAdjustments,
    reason: `Vote restoration: ${reason}`,
    adminUserId,
  })

  await logAudit(prisma, {
    actorId: adminUserId,
    action: AuditAction.RESTORE_VOTES,
    entityType: AuditEntityType.VOTE,
    targetUserId: userId,
    metadata: {
      reason,
      handheldVotes: handheldVotes.length,
      pcVotes: pcVotes.length,
      commentVotes: commentVotes.length,
      pcCommentVotes: pcCommentVotes.length,
      listingsRecalculated: handheldRecalc + pcRecalc,
      commentsRecalculated: commentRecalc + pcCommentRecalc,
      trustAdjustments: trustAdjustmentCount,
    },
    headers,
  })

  return {
    handheldVotesRestored: handheldVotes.length,
    pcVotesRestored: pcVotes.length,
    commentVotesRestored: commentVotes.length,
    pcCommentVotesRestored: pcCommentVotes.length,
    listingsRecalculated: handheldRecalc + pcRecalc,
    commentsRecalculated: commentRecalc + pcCommentRecalc,
    trustAdjustments: trustAdjustmentCount,
  }
}
