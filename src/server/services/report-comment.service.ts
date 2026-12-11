import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { CommentsRepository } from '@/server/repositories/comments.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { logAudit } from '@/server/services/audit.service'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { checkSpamContent } from '@/server/utils/spam-check'
import { type SpamEntityType } from '@/server/utils/spamDetection'
import { canDeleteComment, canEditComment } from '@/utils/permissions'
import { AuditAction, AuditEntityType, type Role } from '@orm'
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

interface CommentActor {
  id: string
  role: Role
}

interface EditReportCommentInput {
  commentId: string
  content: string
  actor: CommentActor
}

interface DeleteReportCommentInput {
  commentId: string
  actor: CommentActor
}

interface ExistingComment {
  userId: string
  deletedAt: Date | null
}

interface CommentTargets {
  reportAuthorId: string | null
  parentReportId: string | null
  threadAuthorIds: string[]
}

// The comment can be deleted between the check and the update.
function rejectDeletedComment(error: unknown): never {
  if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
    return ResourceError.comment.cannotEditDeleted()
  }
  throw error
}

// Handheld and PC Report comments follow the same rules, on the website and in the app.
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

    return this.persist('handheld', input, (tx) =>
      new CommentsRepository(tx).createForListing({
        content: input.content,
        userId: input.userId,
        listingId: input.reportId,
        parentId: input.parentId ?? undefined,
      }),
    )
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

  async editHandheld(input: EditReportCommentInput) {
    const repository = new CommentsRepository(this.prisma)
    const comment = await repository.byId(input.commentId)
    if (!comment) return ResourceError.comment.notFound()
    this.assertCanEdit(comment, input.actor)

    return repository.updateContent(input.commentId, input.content).catch(rejectDeletedComment)
  }

  async editPc(input: EditReportCommentInput) {
    const repository = new PcListingsRepository(this.prisma)
    const comment = await repository.commentById(input.commentId)
    if (!comment) return ResourceError.comment.notFound()
    this.assertCanEdit(comment, input.actor)

    return repository
      .updateCommentContent(input.commentId, input.content)
      .catch(rejectDeletedComment)
  }

  async deleteHandheld(input: DeleteReportCommentInput) {
    const comment = await new CommentsRepository(this.prisma).byId(input.commentId)
    if (!comment) return ResourceError.comment.notFound()
    this.assertCanDelete(comment, input.actor)

    const wasPinned = await this.prisma.$transaction((tx) =>
      new CommentsRepository(tx).deleteAndUnpin(input.commentId),
    )
    if (wasPinned) this.recordUnpin(input, { listingId: comment.listingId })
    return { id: input.commentId }
  }

  async deletePc(input: DeleteReportCommentInput) {
    const comment = await new PcListingsRepository(this.prisma).commentById(input.commentId)
    if (!comment) return ResourceError.comment.notFound()
    this.assertCanDelete(comment, input.actor)

    const wasPinned = await this.prisma.$transaction((tx) =>
      new PcListingsRepository(tx).deleteAndUnpinComment(input.commentId),
    )
    if (wasPinned) this.recordUnpin(input, { pcListingId: comment.pcListingId })
    return { id: input.commentId }
  }

  private assertCanEdit(comment: ExistingComment, actor: CommentActor): void {
    if (comment.deletedAt) return ResourceError.comment.cannotEditDeleted()
    if (!canEditComment(actor.role, comment.userId, actor.id)) {
      return ResourceError.comment.noPermission('edit')
    }
  }

  private assertCanDelete(comment: ExistingComment, actor: CommentActor): void {
    if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()
    if (!canDeleteComment(actor.role, comment.userId, actor.id)) {
      return ResourceError.comment.noPermission('delete')
    }
  }

  private recordUnpin(
    input: DeleteReportCommentInput,
    report: { listingId: string } | { pcListingId: string },
  ): void {
    void logAudit(this.prisma, {
      actorId: input.actor.id,
      action: AuditAction.UNPIN,
      entityType: AuditEntityType.COMMENT,
      entityId: input.commentId,
      metadata: { ...report, reason: 'comment_deleted' },
    })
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
    return this.prisma.$transaction(async (tx) => {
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
  }
}
