import { recordCommentVoted } from '@/server/notifications/events/comment-events'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { isUserBanned } from '@/server/utils/query-builders'
import { updatePcListingVoteCounts } from '@/server/utils/vote-counts'
import {
  handleCommentVoteTrustEffects,
  handleListingVoteTrustEffects,
} from '@/server/utils/vote-trust-effects'
import {
  PC_REPORT_COMMENT_VOTE_TARGET_SELECT,
  PC_REPORT_VOTE_TARGET_SELECT,
  type PcReportCommentVoteTarget,
} from './persistence/pc-reports.prisma'

type VoteCountOperation = 'create' | 'update' | 'delete'

export type CommentVoteTrustAction = 'upvote' | 'downvote' | 'change' | 'remove'

export class PcReportVotesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(operation: (repository: PcReportVotesRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new PcReportVotesRepository(tx)))
  }

  isBanned(userId: string): Promise<boolean> {
    return isUserBanned(this.prisma, userId)
  }

  reportVoteTarget(pcListingId: string) {
    return this.prisma.pcListing.findUnique({
      where: { id: pcListingId },
      select: PC_REPORT_VOTE_TARGET_SELECT,
    })
  }

  findReportVote(userId: string, pcListingId: string) {
    return this.prisma.pcListingVote.findUnique({
      where: { userId_pcListingId: { userId, pcListingId } },
      select: { value: true },
    })
  }

  async createReportVote(userId: string, pcListingId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingVote.create({ data: { userId, pcListingId, value } })
  }

  async changeReportVote(userId: string, pcListingId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingVote.update({
      where: { userId_pcListingId: { userId, pcListingId } },
      data: { value },
    })
  }

  async deleteReportVote(userId: string, pcListingId: string): Promise<void> {
    await this.prisma.pcListingVote.delete({
      where: { userId_pcListingId: { userId, pcListingId } },
    })
  }

  updateReportVoteCounts(
    pcListingId: string,
    operation: VoteCountOperation,
    next: boolean | undefined,
    previous: boolean | undefined,
  ): Promise<void> {
    return updatePcListingVoteCounts(this.prisma, pcListingId, operation, next, previous)
  }

  async applyReportVoteEffects(input: {
    action: VoteAction
    value: boolean
    previousValue: boolean | null
    userId: string
    pcListingId: string
    authorId: string | null
  }): Promise<void> {
    await handleListingVoteTrustEffects({
      tx: this.prisma,
      action: input.action,
      currentValue: input.value,
      previousValue: input.previousValue,
      userId: input.userId,
      listingId: input.pcListingId,
      listingType: 'pc',
      authorId: input.authorId,
    })
    await recordReportVoted(this.prisma, {
      listingId: input.pcListingId,
      listingType: 'pc',
      userId: input.userId,
      action: input.action,
      value: input.value,
    })
  }

  commentVoteTarget(commentId: string): Promise<PcReportCommentVoteTarget | null> {
    return this.prisma.pcListingComment.findUnique({
      where: { id: commentId },
      select: PC_REPORT_COMMENT_VOTE_TARGET_SELECT,
    })
  }

  /** Authors of `commentId` and every comment above it. */
  replyChainAuthorIds(pcListingId: string, commentId: string): Promise<string[]> {
    return new PcListingsRepository(this.prisma).replyChainAuthorIds(pcListingId, commentId)
  }

  findCommentVote(userId: string, commentId: string) {
    return this.prisma.pcListingCommentVote.findUnique({
      where: { userId_commentId: { userId, commentId } },
      select: { value: true },
    })
  }

  async createCommentVote(userId: string, commentId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingCommentVote.create({ data: { userId, commentId, value } })
  }

  async changeCommentVote(userId: string, commentId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingCommentVote.update({
      where: { userId_commentId: { userId, commentId } },
      data: { value },
    })
  }

  async deleteCommentVote(userId: string, commentId: string): Promise<void> {
    await this.prisma.pcListingCommentVote.delete({
      where: { userId_commentId: { userId, commentId } },
    })
  }

  async changeCommentScore(commentId: string, change: number): Promise<number> {
    const comment = await this.prisma.pcListingComment.update({
      where: { id: commentId },
      data: { score: { increment: change } },
      select: { score: true },
    })
    return comment.score
  }

  async applyCommentVoteEffects(input: {
    action: VoteAction
    trustAction: CommentVoteTrustAction
    value: boolean
    previousValue: boolean | null
    comment: PcReportCommentVoteTarget
    voterId: string
    score: number
    scoreChange: number
  }): Promise<void> {
    await handleCommentVoteTrustEffects({
      tx: this.prisma,
      trustAction: input.trustAction,
      newValue: input.value,
      previousValue: input.previousValue,
      commentAuthorId: input.comment.userId,
      voterId: input.voterId,
      commentId: input.comment.id,
      parentEntityId: input.comment.pcListingId,
      listingType: 'pc',
      updatedScore: input.score,
      scoreChange: input.scoreChange,
    })
    await recordCommentVoted(this.prisma, {
      listingType: 'pc',
      commentId: input.comment.id,
      userId: input.voterId,
      action: input.action,
      value: input.value,
    })
  }
}
