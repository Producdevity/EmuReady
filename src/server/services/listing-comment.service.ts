import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import analytics from '@/lib/analytics'
import { ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { CommentsRepository, type MinimalComment } from '@/server/repositories/comments.repository'
import { checkSpamContent } from '@/server/utils/spam-check'
import { type PrismaClient } from '@orm/client'

interface CreateListingCommentInput {
  listingId: string
  content: string
  userId: string
  parentId?: string | null
  humanVerificationToken?: string
  headers?: Headers
}

export class ListingCommentService {
  private readonly comments: CommentsRepository

  constructor(private readonly prisma: PrismaClient) {
    this.comments = new CommentsRepository(prisma)
  }

  async create(input: CreateListingCommentInput): Promise<MinimalComment> {
    const targets = await this.comments.commentTargets(input.listingId, input.parentId)
    if (!targets.listing) return ResourceError.listing.notFound()

    if (input.parentId && targets.parent?.listingId !== input.listingId) {
      return ResourceError.comment.parentNotFound()
    }

    await createUserBlockService(this.prisma).assertCanInteract(input.userId, [
      targets.listing.authorId,
      ...targets.threadAuthorIds,
    ])

    if (!(await this.comments.userExists(input.userId))) {
      return ResourceError.user.notInDatabase(input.userId)
    }

    await checkSpamContent({
      prisma: this.prisma,
      userId: input.userId,
      content: input.content,
      entityType: 'comment',
      challengeMode: 'challenge',
      humanVerificationToken: input.humanVerificationToken,
      headers: input.headers,
    })

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await new CommentsRepository(tx).createForListing({
        content: input.content,
        userId: input.userId,
        listingId: input.listingId,
        parentId: input.parentId ?? undefined,
      })
      await recordCommentCreated(tx, {
        listingType: 'handheld',
        reportId: input.listingId,
        commentId: created.id,
        parentId: input.parentId ?? null,
        userId: input.userId,
      })
      return created
    })

    this.trackCreatedComment(comment.id, input)
    void this.trackFirstComment(input.userId).catch((error: unknown) => {
      logger.error('[ListingCommentService] Failed to track first comment analytics', error, {
        userId: input.userId,
        commentId: comment.id,
      })
    })

    return comment
  }

  private trackCreatedComment(commentId: string, input: CreateListingCommentInput): void {
    analytics.engagement.comment({
      action: input.parentId ? 'reply' : 'created',
      commentId,
      listingId: input.listingId,
      isReply: Boolean(input.parentId),
      contentLength: input.content.length,
    })
  }

  private async trackFirstComment(userId: string): Promise<void> {
    const userCommentCount = await this.comments.countByUser(userId)

    if (userCommentCount === 1) {
      analytics.userJourney.firstTimeAction({ userId, action: 'first_comment' })
    }
  }
}
