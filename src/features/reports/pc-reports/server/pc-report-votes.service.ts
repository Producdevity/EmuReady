import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type VoteCommentSchema } from '@/schemas/mobile'
import { type VotePcListingSchema } from '@/schemas/pcListing'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { type CommentVoteTrustAction, PcReportVotesRepository } from './pc-report-votes.repository'
import type { PcReportCommentVoteResultSchema } from '../shared/pc-reports.schemas'

export interface PcReportVoteOutcome {
  action: VoteAction
  userVote: boolean | null
}

export type PcReportCommentVoteOutcome = z.output<typeof PcReportCommentVoteResultSchema>

/** Blocks between the voter and the people whose content they vote on. */
export interface VoteBlockGuard {
  assertCanVote(
    actorId: string,
    contentAuthorIds: readonly (string | null)[],
    vote: { existing: boolean | null; next: boolean | null },
  ): Promise<void>
}

export class PcReportVotesService {
  constructor(
    private readonly repository: PcReportVotesRepository,
    private readonly blocks: VoteBlockGuard,
  ) {}

  /** Repeating the current vote removes it. */
  async voteOnReport(
    input: z.output<typeof VotePcListingSchema>,
    userId: string,
  ): Promise<PcReportVoteOutcome> {
    if (await this.repository.isBanned(userId)) return AppError.shadowBanned()
    const report = await this.repository.reportVoteTarget(input.pcListingId)
    if (!report) return ResourceError.pcListing.notFound()

    return this.repository.transaction(async (repository) => {
      const existing = await repository.findReportVote(userId, input.pcListingId)
      const previousValue = existing?.value ?? null
      await this.blocks.assertCanVote(userId, [report.authorId], {
        existing: previousValue,
        next: input.value,
      })

      let action: VoteAction
      if (previousValue === null) {
        await repository.createReportVote(userId, input.pcListingId, input.value)
        await repository.updateReportVoteCounts(input.pcListingId, 'create', input.value, undefined)
        action = 'created'
      } else if (previousValue === input.value) {
        await repository.deleteReportVote(userId, input.pcListingId)
        await repository.updateReportVoteCounts(
          input.pcListingId,
          'delete',
          undefined,
          previousValue,
        )
        action = 'deleted'
      } else {
        await repository.changeReportVote(userId, input.pcListingId, input.value)
        await repository.updateReportVoteCounts(
          input.pcListingId,
          'update',
          input.value,
          previousValue,
        )
        action = 'updated'
      }

      await repository.applyReportVoteEffects({
        action,
        value: input.value,
        previousValue,
        userId,
        pcListingId: input.pcListingId,
        authorId: report.authorId,
      })

      return { action, userVote: action === 'deleted' ? null : input.value }
    })
  }

  /** Repeating the current vote, or voting `null`, removes it. */
  async voteOnComment(
    input: z.output<typeof VoteCommentSchema>,
    userId: string,
  ): Promise<PcReportCommentVoteOutcome> {
    if (await this.repository.isBanned(userId)) return AppError.shadowBanned()
    const comment = await this.repository.commentVoteTarget(input.commentId)
    if (!comment) return ResourceError.comment.notFound()

    return this.repository.transaction(async (repository) => {
      const replyChainAuthorIds = await repository.replyChainAuthorIds(
        comment.pcListingId,
        comment.id,
      )
      const existing = await repository.findCommentVote(userId, comment.id)
      const previousValue = existing?.value ?? null
      await this.blocks.assertCanVote(
        userId,
        [comment.pcListing.authorId, ...replyChainAuthorIds],
        { existing: previousValue, next: input.value },
      )

      const change = commentVoteChange(previousValue, input.value)
      if (!change) return { userVote: null, score: comment.score }

      const score = await repository.changeCommentScore(comment.id, change.scoreChange)
      if (change.action === 'created') {
        await repository.createCommentVote(userId, comment.id, change.value)
      } else if (change.action === 'updated') {
        await repository.changeCommentVote(userId, comment.id, change.value)
      } else {
        await repository.deleteCommentVote(userId, comment.id)
      }
      await repository.applyCommentVoteEffects({
        ...change,
        previousValue,
        comment,
        voterId: userId,
        score,
      })

      return { userVote: change.action === 'deleted' ? null : change.value, score }
    })
  }
}

interface CommentVoteChange {
  action: VoteAction
  trustAction: CommentVoteTrustAction
  value: boolean
  scoreChange: number
}

function commentVoteChange(
  previous: boolean | null,
  requested: boolean | null,
): CommentVoteChange | null {
  if (previous === null) {
    if (requested === null) return null
    return {
      action: 'created',
      trustAction: requested ? 'upvote' : 'downvote',
      value: requested,
      scoreChange: requested ? 1 : -1,
    }
  }
  if (requested === null || requested === previous) {
    return {
      action: 'deleted',
      trustAction: 'remove',
      value: previous,
      scoreChange: previous ? -1 : 1,
    }
  }
  return {
    action: 'updated',
    trustAction: 'change',
    value: requested,
    scoreChange: requested ? 2 : -2,
  }
}

export function createPcReportVotesService(
  prisma: PrismaRepositoryClient,
  blocks: VoteBlockGuard,
): PcReportVotesService {
  return new PcReportVotesService(new PcReportVotesRepository(prisma), blocks)
}
