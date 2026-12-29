import { TRUST_ACTIONS } from '@/lib/trust/config'
import { TrustService } from '@/lib/trust/service'
import { logAudit } from '@/server/services/audit.service'
import { AuditAction, AuditEntityType, TrustAction, type Prisma } from '@orm/client'
import { type VoteGroups, VoteNullificationRepository } from './vote-nullification.repository'

interface ModerationParams {
  userId: string
  adminUserId: string
  reason: string
  headers?: Headers | Record<string, string>
}

type NullifyParams = ModerationParams & { includeCommentVotes: boolean }

function trustChanges(groups: VoteGroups, userId: string, direction: -1 | 1) {
  const adjustments = new Map<string, number>()
  function adjust(id: string, action: TrustAction) {
    const amount = direction * TRUST_ACTIONS[action].weight
    adjustments.set(id, (adjustments.get(id) ?? 0) + amount)
  }

  for (const votes of Object.values(groups)) {
    for (const { target, authorId, value } of votes) {
      if (target === 'report') {
        adjust(userId, value ? TrustAction.UPVOTE : TrustAction.DOWNVOTE)
        if (!authorId || authorId === userId) continue
        adjust(
          authorId,
          value ? TrustAction.LISTING_RECEIVED_UPVOTE : TrustAction.LISTING_RECEIVED_DOWNVOTE,
        )
      } else if (authorId !== userId) {
        adjust(
          authorId,
          value ? TrustAction.COMMENT_RECEIVED_UPVOTE : TrustAction.COMMENT_RECEIVED_DOWNVOTE,
        )
      }
    }
  }
  return adjustments
}

async function changeNullification(
  tx: Prisma.TransactionClient,
  params: NullifyParams,
  operation: 'nullify' | 'restore',
) {
  const { userId, adminUserId, reason, headers, includeCommentVotes } = params
  const restore = operation === 'restore'
  const repository = new VoteNullificationRepository(tx)
  const groups = await repository.findVotes(userId, restore, includeCommentVotes)
  const counts = {
    handheldVotes: groups.handheldVotes.length,
    pcVotes: groups.pcVotes.length,
    commentVotes: groups.commentVotes.length,
    pcCommentVotes: groups.pcCommentVotes.length,
  }
  if (Object.values(counts).every((count) => count === 0)) {
    return { ...counts, listingsRecalculated: 0, commentsRecalculated: 0, trustAdjustments: 0 }
  }

  await repository.setNullifiedAt(groups, restore ? null : new Date())
  const recounted = await repository.recount(groups)
  const trustAdjustments = await TrustService.inTransaction(tx).applyBulkManualAdjustments({
    adjustments: trustChanges(groups, userId, restore ? 1 : -1),
    reason: restore ? `Vote restoration: ${reason}` : `Vote nullification: ${reason}`,
    adminUserId,
  })

  const result = { ...counts, ...recounted, trustAdjustments }
  await logAudit(tx, {
    actorId: adminUserId,
    action: restore ? AuditAction.RESTORE_VOTES : AuditAction.NULLIFY_VOTES,
    entityType: AuditEntityType.VOTE,
    targetUserId: userId,
    metadata: { reason, ...result },
    headers,
  })
  return result
}

export async function nullifyUserVotes(tx: Prisma.TransactionClient, params: NullifyParams) {
  const { handheldVotes, pcVotes, commentVotes, pcCommentVotes, ...effects } =
    await changeNullification(tx, params, 'nullify')
  return {
    handheldVotesNullified: handheldVotes,
    pcVotesNullified: pcVotes,
    commentVotesNullified: commentVotes,
    pcCommentVotesNullified: pcCommentVotes,
    ...effects,
  }
}

export async function restoreUserVotes(tx: Prisma.TransactionClient, params: ModerationParams) {
  const { handheldVotes, pcVotes, commentVotes, pcCommentVotes, ...effects } =
    await changeNullification(tx, { ...params, includeCommentVotes: true }, 'restore')
  return {
    handheldVotesRestored: handheldVotes,
    pcVotesRestored: pcVotes,
    commentVotesRestored: commentVotes,
    pcCommentVotesRestored: pcCommentVotes,
    ...effects,
  }
}
