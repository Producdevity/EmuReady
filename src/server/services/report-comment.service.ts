import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import analytics from '@/lib/analytics'
import { ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { type ListingType } from '@/schemas/common'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { CommentsRepository } from '@/server/repositories/comments.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { checkSpamContent } from '@/server/utils/spam-check'
import { type SpamEntityType } from '@/server/utils/spamDetection'
import { type Prisma, type PrismaClient } from '@orm/client'

interface CreateReportCommentInput {
  reportId: string
  content: string
  userId: string
  parentId?: string | null
  // Clients that cannot show a human verification challenge pass 'block'.
  challengeMode: 'challenge' | 'block'
  humanVerificationToken?: string
  headers?: Headers
}

interface CommentTargets {
  reportAuthorId: string | null
  parentReportId: string | null
  threadAuthorIds: string[]
}

// Comment creation for Handheld and PC Reports: the same checks, and the comment and its
// notification event in one transaction.
export class ReportCommentService {
  constructor(private readonly prisma: PrismaClient) {}

  async createHandheld(input: CreateReportCommentInput) {
    const targets = await new CommentsRepository(this.prisma).commentTargets(
      input.reportId,
      input.parentId,
    )
    if (!targets.listing) return ResourceError.listing.notFound()
    await this.assertCanComment(input, 'comment', {
      reportAuthorId: targets.listing.authorId,
      parentReportId: targets.parent?.listingId ?? null,
      threadAuthorIds: targets.threadAuthorIds,
    })

    const comment = await this.persist('handheld', input, (tx) =>
      new CommentsRepository(tx).createForListing({
        content: input.content,
        userId: input.userId,
        listingId: input.reportId,
        parentId: input.parentId ?? undefined,
      }),
    )
    void this.trackFirstComment(input.userId).catch((error: unknown) => {
      logger.error('[ReportCommentService] Failed to track first comment analytics', error, {
        userId: input.userId,
        commentId: comment.id,
      })
    })
    return comment
  }

  async createPc(input: CreateReportCommentInput) {
    const targets = await new PcListingsRepository(this.prisma).commentTargets(
      input.reportId,
      input.parentId,
    )
    if (!targets.pcListing) return ResourceError.pcListing.notFound()
    await this.assertCanComment(input, 'pcComment', {
      reportAuthorId: targets.pcListing.authorId,
      parentReportId: targets.parent?.pcListingId ?? null,
      threadAuthorIds: targets.threadAuthorIds,
    })

    return this.persist('pc', input, (tx) =>
      new PcListingsRepository(tx).createComment({
        content: input.content,
        userId: input.userId,
        pcListingId: input.reportId,
        parentId: input.parentId,
      }),
    )
  }

  private async assertCanComment(
    input: CreateReportCommentInput,
    spamEntityType: SpamEntityType,
    targets: CommentTargets,
  ): Promise<void> {
    if (input.parentId && targets.parentReportId !== input.reportId) {
      return ResourceError.comment.parentNotFound()
    }

    await createUserBlockService(this.prisma).assertCanInteract(input.userId, [
      targets.reportAuthorId,
      ...targets.threadAuthorIds,
    ])

    if (!(await new CommentsRepository(this.prisma).userExists(input.userId))) {
      return ResourceError.user.notInDatabase(input.userId)
    }

    await checkSpamContent({
      prisma: this.prisma,
      userId: input.userId,
      content: input.content,
      entityType: spamEntityType,
      challengeMode: input.challengeMode,
      humanVerificationToken: input.humanVerificationToken,
      headers: input.headers,
    })
  }

  private async persist<TComment extends { id: string }>(
    reportType: ListingType,
    input: CreateReportCommentInput,
    insert: (tx: Prisma.TransactionClient) => Promise<TComment>,
  ): Promise<TComment> {
    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await insert(tx)
      await recordCommentCreated(tx, {
        listingType: reportType,
        reportId: input.reportId,
        commentId: created.id,
        parentId: input.parentId ?? null,
        userId: input.userId,
      })
      return created
    })

    analytics.engagement.comment({
      action: input.parentId ? 'reply' : 'created',
      commentId: comment.id,
      listingId: input.reportId,
      isReply: Boolean(input.parentId),
      contentLength: input.content.length,
    })
    return comment
  }

  // The first_comment journey step counts Handheld Report comments only.
  private async trackFirstComment(userId: string): Promise<void> {
    const userCommentCount = await new CommentsRepository(this.prisma).countByUser(userId)
    if (userCommentCount === 1) {
      analytics.userJourney.firstTimeAction({ userId, action: 'first_comment' })
    }
  }
}
