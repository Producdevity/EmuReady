import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { AppError, ResourceError } from '@/lib/errors'
import {
  CreateCommentSchema,
  EditCommentSchema,
  DeleteCommentSchema,
  GetSortedCommentsSchema,
  CreateVoteComment,
  PinCommentSchema,
  UnpinCommentSchema,
} from '@/schemas/listing'
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/api/trpc'
import { buildCommentThread } from '@/server/api/utils/comment-thread'
import { canManageCommentPins } from '@/server/api/utils/pinPermissions'
import { recordCommentVoted } from '@/server/notifications/events/comment-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import { CommentsRepository } from '@/server/repositories/comments.repository'
import { logAudit } from '@/server/services/audit.service'
import { ReportCommentService } from '@/server/services/report-comment.service'
import { isUserBanned } from '@/server/utils/query-builders'
import { handleCommentVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { canDeleteComment, canEditComment } from '@/utils/permissions'
import { AuditAction, AuditEntityType } from '@orm/client'

export const commentsRouter = createTRPCRouter({
  create: protectedProcedure.input(CreateCommentSchema).mutation(async ({ ctx, input }) => {
    return new ReportCommentService(ctx.prisma).createHandheld({
      reportId: input.listingId,
      content: input.content,
      userId: ctx.session.user.id,
      parentId: input.parentId,
      challengeMode: 'challenge',
      humanVerificationToken: input.humanVerificationToken,
      headers: ctx.headers,
    })
  }),

  getSorted: publicProcedure.input(GetSortedCommentsSchema).query(async ({ ctx, input }) => {
    const repository = new CommentsRepository(ctx.prisma)
    const listing = await repository.threadPinContext(input.listingId)

    if (!listing) return ResourceError.listing.notFound()

    const comments = await repository.listThread(input.listingId, {
      viewerRole: ctx.session?.user?.role,
      viewerId: ctx.session?.user?.id,
    })

    return buildCommentThread(comments, { sortBy: input.sortBy, pin: listing })
  }),

  edit: protectedProcedure.input(EditCommentSchema).mutation(async ({ ctx, input }) => {
    const repository = new CommentsRepository(ctx.prisma)
    const comment = await repository.byId(input.commentId)

    if (!comment) return ResourceError.comment.notFound()

    if (comment.deletedAt) return ResourceError.comment.cannotEditDeleted()

    const canEdit = canEditComment(ctx.session.user.role, comment.user.id, ctx.session.user.id)

    if (!canEdit) return ResourceError.comment.noPermission('edit')

    return repository.update(input.commentId, {
      content: input.content,
      isEdited: true,
      updatedAt: new Date(),
    })
  }),

  delete: protectedProcedure.input(DeleteCommentSchema).mutation(async ({ ctx, input }) => {
    const repository = new CommentsRepository(ctx.prisma)
    const comment = await repository.byId(input.commentId)

    if (!comment) return ResourceError.comment.notFound()

    if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()

    const canDelete = canDeleteComment(ctx.session.user.role, comment.user.id, ctx.session.user.id)

    if (!canDelete) return ResourceError.comment.noPermission('delete')

    const wasPinned = comment.listing?.pinnedCommentId === comment.id

    await repository.delete(input.commentId)

    if (wasPinned && comment.listing) {
      await ctx.prisma.listing.update({
        where: { id: comment.listing.id },
        data: {
          pinnedCommentId: null,
          pinnedByUserId: null,
          pinnedAt: null,
        },
      })

      void logAudit(ctx.prisma, {
        actorId: ctx.session.user.id,
        action: AuditAction.UNPIN,
        entityType: AuditEntityType.COMMENT,
        entityId: comment.id,
        metadata: {
          listingId: comment.listing.id,
          reason: 'comment_deleted',
        },
      })
    }

    return comment
  }),

  vote: protectedProcedure.input(CreateVoteComment).mutation(async ({ ctx, input }) => {
    const { commentId, value } = input
    const userId = ctx.session.user.id

    if (await isUserBanned(ctx.prisma, userId)) {
      return AppError.shadowBanned()
    }

    const comment = await ctx.prisma.comment.findUnique({
      where: { id: commentId },
      include: { listing: { select: { authorId: true } } },
    })

    if (!comment) return ResourceError.comment.notFound()

    const replyChainAuthorIds = await new CommentsRepository(ctx.prisma).replyChainAuthorIds(
      comment.listingId,
      comment.id,
    )

    // Fetch `existingVote` inside the transaction: two concurrent votes from
    // the same user could both read null and both attempt to insert,
    // producing a Prisma P2002 on the second. Keeping the read and write
    // under the same isolation avoids the race.
    const result = await ctx.prisma.$transaction(async (tx) => {
      const existingVote = await tx.commentVote.findUnique({
        where: { userId_commentId: { userId, commentId } },
      })
      await createUserBlockService(tx).assertCanVote(
        userId,
        [comment.listing.authorId, ...replyChainAuthorIds],
        { existing: existingVote?.value ?? null, next: value },
      )

      let voteResult
      let scoreChange: number
      let trustActionNeeded: 'upvote' | 'downvote' | 'change' | 'remove' | null
      let voteAction: VoteAction

      if (existingVote) {
        // If vote is the same, remove the vote (toggle)
        if (existingVote.value === value) {
          await tx.commentVote.delete({
            where: { userId_commentId: { userId, commentId } },
          })

          // Update score: if removing upvote, decrement score, if removing downvote, increment score
          scoreChange = existingVote.value ? -1 : 1
          voteResult = { message: 'Vote removed' }
          trustActionNeeded = 'remove'
          voteAction = 'deleted'
        } else {
          voteResult = await tx.commentVote.update({
            where: { userId_commentId: { userId, commentId } },
            data: { value },
          })

          // Update score: changing from downvote to upvote = +2, from upvote to downvote = -2
          scoreChange = value ? 2 : -2
          trustActionNeeded = 'change'
          voteAction = 'updated'
        }
      } else {
        voteResult = await tx.commentVote.create({
          data: { userId, commentId, value },
        })

        // Update score: +1 for upvote, -1 for downvote
        scoreChange = value ? 1 : -1
        trustActionNeeded = value ? 'upvote' : 'downvote'
        voteAction = 'created'
      }

      // Update the comment score
      const updatedComment = await tx.comment.update({
        where: { id: commentId },
        data: { score: { increment: scoreChange } },
      })

      if (trustActionNeeded) {
        await handleCommentVoteTrustEffects({
          tx,
          trustAction: trustActionNeeded,
          newValue: value,
          previousValue: existingVote?.value ?? null,
          commentAuthorId: comment.userId,
          voterId: userId,
          commentId,
          parentEntityId: comment.listingId,
          listingType: 'handheld',
          updatedScore: updatedComment.score,
          scoreChange,
        })
      }

      await recordCommentVoted(tx, {
        listingType: 'handheld',
        commentId,
        userId,
        action: voteAction,
        value,
      })

      return voteResult
    })
    return result
  }),

  pinComment: protectedProcedure.input(PinCommentSchema).mutation(async ({ ctx, input }) => {
    const { commentId, listingId, replaceExisting } = input
    const userId = ctx.session.user.id
    const userRole = ctx.session.user.role

    const comment = await ctx.prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        listing: {
          select: {
            id: true,
            emulatorId: true,
            pinnedCommentId: true,
            pinnedByUserId: true,
          },
        },
      },
    })

    if (!comment) return ResourceError.comment.notFound()
    if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()
    if (comment.listingId !== listingId)
      return AppError.badRequest('Comment does not belong to this report')
    if (!comment.listing) return ResourceError.listing.notFound()

    const listing = comment.listing

    const canPin = await canManageCommentPins({
      prisma: ctx.prisma,
      userRole,
      userId,
      emulatorId: listing.emulatorId,
    })

    if (!canPin) return ResourceError.comment.noPermission('pin')

    if (listing.pinnedCommentId && listing.pinnedCommentId !== comment.id && !replaceExisting) {
      return ResourceError.comment.alreadyPinned()
    }

    const previousPinnedId = listing.pinnedCommentId

    const updatedListing = await ctx.prisma.listing.update({
      where: { id: listing.id },
      data: {
        pinnedCommentId: comment.id,
        pinnedByUserId: userId,
        pinnedAt: new Date(),
      },
      select: {
        id: true,
        pinnedCommentId: true,
        pinnedAt: true,
      },
    })

    void logAudit(ctx.prisma, {
      actorId: userId,
      action: AuditAction.PIN,
      entityType: AuditEntityType.COMMENT,
      entityId: comment.id,
      metadata: {
        listingId: listing.id,
        previousPinnedCommentId: previousPinnedId,
      },
    })

    return updatedListing
  }),

  unpinComment: protectedProcedure.input(UnpinCommentSchema).mutation(async ({ ctx, input }) => {
    const { listingId } = input
    const userId = ctx.session.user.id
    const userRole = ctx.session.user.role

    const listing = await ctx.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        emulatorId: true,
        pinnedCommentId: true,
      },
    })

    if (!listing) return ResourceError.listing.notFound()
    if (!listing.pinnedCommentId) return ResourceError.comment.notPinned()

    const canUnpin = await canManageCommentPins({
      prisma: ctx.prisma,
      userRole,
      userId,
      emulatorId: listing.emulatorId,
    })

    if (!canUnpin) return ResourceError.comment.noPermission('unpin')

    const previousPinnedId = listing.pinnedCommentId

    await ctx.prisma.listing.update({
      where: { id: listing.id },
      data: {
        pinnedCommentId: null,
        pinnedByUserId: null,
        pinnedAt: null,
      },
    })

    void logAudit(ctx.prisma, {
      actorId: userId,
      action: AuditAction.UNPIN,
      entityType: AuditEntityType.COMMENT,
      entityId: previousPinnedId,
      metadata: { listingId: listing.id },
    })

    return { success: true }
  }),
})
