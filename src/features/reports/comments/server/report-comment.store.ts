import { type ListingType } from '@/schemas/common'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { logAudit } from '@/server/services/audit.service'
import { isUserBanned } from '@/server/utils/query-builders'
import { type SpamEntityType } from '@/server/utils/spamDetection'
import {
  type CommentVoteTrustAction,
  handleCommentVoteTrustEffects,
} from '@/server/utils/vote-trust-effects'
import { type AuditAction, AuditEntityType, type Role } from '@orm/client'
import { type ReportCommentContext } from './persistence/report-comment.prisma'

export interface StoredComment {
  id: string
  userId: string
  parentId: string | null
  deletedAt: Date | null
  score: number
  reportId: string
}

export interface ThreadNode {
  id: string
  parentId: string | null
  userId: string
}

export interface ThreadComment extends ThreadNode {
  content: string
  createdAt: Date
  deletedAt: Date | null
  score: number
}

export interface NewComment {
  reportId: string
  userId: string
  content: string
  parentId: string | null
}

export abstract class ReportCommentStore<Comment extends ThreadComment> extends PrismaRepository {
  abstract readonly reportType: ListingType
  abstract readonly reportIdKey: 'listingId' | 'pcListingId'
  abstract readonly spamEntityType: SpamEntityType

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected abstract withClient(prisma: PrismaRepositoryClient): ReportCommentStore<Comment>

  abstract report(reportId: string): Promise<ReportCommentContext | null>
  abstract comment(commentId: string): Promise<StoredComment | null>
  abstract threadNodes(reportId: string): Promise<ThreadNode[]>
  abstract threadComments(reportId: string, viewerRole: Role | undefined): Promise<Comment[]>
  abstract viewerVotes(reportId: string, viewerId: string): Promise<Map<string, boolean>>
  abstract votesOn(commentIds: string[], userId: string): Promise<Map<string, boolean>>
  abstract create(comment: NewComment): Promise<Comment>
  abstract updateContent(commentId: string, content: string): Promise<Comment>
  abstract softDelete(commentId: string): Promise<void>
  abstract unpinIfPinned(commentId: string): Promise<boolean>
  abstract pin(
    reportId: string,
    commentId: string,
    userId: string,
  ): Promise<{ id: string; pinnedCommentId: string | null; pinnedAt: Date | null }>
  abstract unpin(reportId: string): Promise<void>
  abstract findVote(userId: string, commentId: string): Promise<boolean | null>
  abstract createVote(userId: string, commentId: string, value: boolean): Promise<void>
  abstract changeVote(userId: string, commentId: string, value: boolean): Promise<void>
  abstract deleteVote(userId: string, commentId: string): Promise<void>
  abstract changeScore(commentId: string, change: number): Promise<number>

  transaction<T>(operation: (store: ReportCommentStore<Comment>) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(this.withClient(tx)))
  }

  async userExists(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    return user !== null
  }

  isBanned(userId: string): Promise<boolean> {
    return isUserBanned(this.prisma, userId)
  }

  async isVerifiedDeveloper(userId: string, emulatorId: string): Promise<boolean> {
    const verified = await this.prisma.verifiedDeveloper.findFirst({
      where: { userId, emulatorId },
      select: { id: true },
    })
    return verified !== null
  }

  audit(entry: {
    actorId: string
    action: AuditAction
    commentId: string
    reportId: string
    metadata?: Record<string, unknown>
  }): void {
    void logAudit(this.prisma, {
      actorId: entry.actorId,
      action: entry.action,
      entityType: AuditEntityType.COMMENT,
      entityId: entry.commentId,
      metadata: { [this.reportIdKey]: entry.reportId, ...entry.metadata },
    })
  }

  recordCreated(comment: { id: string } & NewComment): Promise<void> {
    return recordCommentCreated(this.prisma, {
      listingType: this.reportType,
      reportId: comment.reportId,
      commentId: comment.id,
      parentId: comment.parentId,
      userId: comment.userId,
    })
  }

  async recordVoted(input: {
    comment: StoredComment
    voterId: string
    action: VoteAction
    trustAction: CommentVoteTrustAction
    value: boolean
    previousValue: boolean | null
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
      parentEntityId: input.comment.reportId,
      listingType: this.reportType,
      updatedScore: input.score,
      scoreChange: input.scoreChange,
    })
    await recordCommentVoted(this.prisma, {
      listingType: this.reportType,
      commentId: input.comment.id,
      userId: input.voterId,
      action: input.action,
      value: input.value,
    })
  }
}
