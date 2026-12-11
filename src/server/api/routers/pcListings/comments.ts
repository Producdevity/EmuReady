import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { AppError, ResourceError } from '@/lib/errors'
import {
  CreatePcListingCommentSchema,
  DeletePcListingCommentSchema,
  GetPcListingCommentsSchema,
  PinPcListingCommentSchema,
  UnpinPcListingCommentSchema,
  UpdatePcListingCommentSchema,
  VotePcListingCommentSchema,
} from '@/schemas/pcListing'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'
import { buildCommentThread } from '@/server/api/utils/comment-thread'
import { canManageCommentPins } from '@/server/api/utils/pinPermissions'
import { recordCommentVoted } from '@/server/notifications/events/comment-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { logAudit } from '@/server/services/audit.service'
import { ReportCommentService } from '@/server/services/report-comment.service'
import { isUserBanned } from '@/server/utils/query-builders'
import { handleCommentVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { canDeleteComment, canEditComment } from '@/utils/permissions'
import { AuditAction, AuditEntityType } from '@orm'

export const commentsRouter = createTRPCRouter({
  get: publicProcedure.input(GetPcListingCommentsSchema).query(async ({ ctx, input }) => {
    const { pcListingId, sortBy = 'newest', limit = 50, offset = 0 } = input

    const repository = new PcListingsRepository(ctx.prisma)
    const pcListing = await repository.commentThreadPinContext(pcListingId)

    if (!pcListing) return ResourceError.pcListing.notFound()

    const comments = await repository.listCommentThread(pcListingId, {
      viewerRole: ctx.session?.user?.role,
      viewerId: ctx.session?.user?.id,
    })
    const thread = buildCommentThread(comments, { sortBy, pin: pcListing })

    return { ...thread, comments: thread.comments.slice(offset, offset + limit) }
  }),

  create: protectedProcedure
    .input(CreatePcListingCommentSchema)
    .mutation(async ({ ctx, input }) => {
      return new ReportCommentService(ctx.prisma).createPc({
        reportId: input.pcListingId,
        content: input.content,
        userId: ctx.session.user.id,
        parentId: input.parentId,
        challengeMode: 'challenge',
        humanVerificationToken: input.humanVerificationToken,
        headers: ctx.headers,
      })
    }),

  edit: protectedProcedure.input(UpdatePcListingCommentSchema).mutation(async ({ ctx, input }) => {
    const comment = await ctx.prisma.pcListingComment.findUnique({
      where: { id: input.commentId },
      include: { user: { select: { id: true } } },
    })

    if (!comment) return ResourceError.comment.notFound()
    if (comment.deletedAt) return ResourceError.comment.cannotEditDeleted()

    const canEdit = canEditComment(ctx.session.user.role, comment.user.id, ctx.session.user.id)

    if (!canEdit) {
      return ResourceError.comment.noPermission('edit')
    }

    return ctx.prisma.pcListingComment.update({
      where: { id: input.commentId },
      data: {
        content: input.content,
        isEdited: true,
        updatedAt: new Date(),
      },
      include: {
        user: {
          select: { id: true, name: true, profileImage: true, role: true },
        },
      },
    })
  }),

  delete: protectedProcedure
    .input(DeletePcListingCommentSchema)
    .mutation(async ({ ctx, input }) => {
      const comment = await ctx.prisma.pcListingComment.findUnique({
        where: { id: input.commentId },
        include: {
          user: { select: { id: true } },
          pcListing: {
            select: {
              id: true,
              pinnedCommentId: true,
            },
          },
        },
      })

      if (!comment) return ResourceError.comment.notFound()
      if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()

      const canDelete = canDeleteComment(
        ctx.session.user.role,
        comment.user.id,
        ctx.session.user.id,
      )

      if (!canDelete) {
        return ResourceError.comment.noPermission('delete')
      }

      const wasPinned = comment.pcListing?.pinnedCommentId === comment.id

      const updatedComment = await ctx.prisma.pcListingComment.update({
        where: { id: input.commentId },
        data: { deletedAt: new Date() },
      })

      if (wasPinned && comment.pcListing) {
        await ctx.prisma.pcListing.update({
          where: { id: comment.pcListing.id },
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
            pcListingId: comment.pcListing.id,
            reason: 'comment_deleted',
          },
        })
      }

      return updatedComment
    }),

  vote: protectedProcedure.input(VotePcListingCommentSchema).mutation(async ({ ctx, input }) => {
    const { commentId, value } = input
    const userId = ctx.session.user.id

    if (await isUserBanned(ctx.prisma, userId)) {
      return AppError.shadowBanned()
    }

    const comment = await ctx.prisma.pcListingComment.findUnique({
      where: { id: commentId },
      include: { pcListing: { select: { authorId: true } } },
    })

    if (!comment) {
      return ResourceError.comment.notFound()
    }

    const replyChainAuthorIds = await new PcListingsRepository(ctx.prisma).replyChainAuthorIds(
      comment.pcListingId,
      comment.id,
    )

    const result = await ctx.prisma.$transaction(async (tx) => {
      const existingVote = await tx.pcListingCommentVote.findUnique({
        where: { userId_commentId: { userId, commentId } },
      })
      await createUserBlockService(tx).assertCanVote(
        userId,
        [comment.pcListing.authorId, ...replyChainAuthorIds],
        { existing: existingVote?.value ?? null, next: value },
      )

      let voteResult
      let scoreChange: number
      let trustAction: 'upvote' | 'downvote' | 'change' | 'remove' | null
      let voteAction: VoteAction

      if (existingVote) {
        if (existingVote.value === value) {
          await tx.pcListingCommentVote.delete({
            where: { userId_commentId: { userId, commentId } },
          })
          scoreChange = existingVote.value ? -1 : 1
          voteResult = { message: 'Vote removed' }
          trustAction = 'remove'
          voteAction = 'deleted'
        } else {
          voteResult = await tx.pcListingCommentVote.update({
            where: { userId_commentId: { userId, commentId } },
            data: { value },
          })
          scoreChange = value ? 2 : -2
          trustAction = 'change'
          voteAction = 'updated'
        }
      } else {
        voteResult = await tx.pcListingCommentVote.create({
          data: { userId, commentId, value },
        })
        scoreChange = value ? 1 : -1
        trustAction = value ? 'upvote' : 'downvote'
        voteAction = 'created'
      }

      const updatedComment = await tx.pcListingComment.update({
        where: { id: commentId },
        data: { score: { increment: scoreChange } },
      })

      if (trustAction) {
        await handleCommentVoteTrustEffects({
          tx,
          trustAction,
          newValue: value,
          previousValue: existingVote?.value ?? null,
          commentAuthorId: comment.userId,
          voterId: userId,
          commentId,
          parentEntityId: comment.pcListingId,
          listingType: 'pc',
          updatedScore: updatedComment.score,
          scoreChange,
        })
      }

      await recordCommentVoted(tx, {
        listingType: 'pc',
        commentId,
        userId,
        action: voteAction,
        value,
      })

      return voteResult
    })
    return result
  }),

  pinComment: protectedProcedure
    .input(PinPcListingCommentSchema)
    .mutation(async ({ ctx, input }) => {
      const { commentId, pcListingId, replaceExisting } = input
      const userId = ctx.session.user.id
      const userRole = ctx.session.user.role

      const comment = await ctx.prisma.pcListingComment.findUnique({
        where: { id: commentId },
        include: {
          pcListing: {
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
      if (comment.pcListingId !== pcListingId) {
        return AppError.badRequest('Comment does not belong to this PC report')
      }
      if (!comment.pcListing) return ResourceError.pcListing.notFound()

      const pcListing = comment.pcListing

      const canPin = await canManageCommentPins({
        prisma: ctx.prisma,
        userRole,
        userId,
        emulatorId: pcListing.emulatorId,
      })

      if (!canPin) return ResourceError.comment.noPermission('pin')

      if (
        pcListing.pinnedCommentId &&
        pcListing.pinnedCommentId !== comment.id &&
        !replaceExisting
      ) {
        return ResourceError.comment.alreadyPinned()
      }

      const previousPinnedId = pcListing.pinnedCommentId

      const updatedPcListing = await ctx.prisma.pcListing.update({
        where: { id: pcListing.id },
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
          pcListingId: pcListing.id,
          previousPinnedCommentId: previousPinnedId,
        },
      })

      return updatedPcListing
    }),

  unpinComment: protectedProcedure
    .input(UnpinPcListingCommentSchema)
    .mutation(async ({ ctx, input }) => {
      const { pcListingId } = input
      const userId = ctx.session.user.id
      const userRole = ctx.session.user.role

      const pcListing = await ctx.prisma.pcListing.findUnique({
        where: { id: pcListingId },
        select: {
          id: true,
          emulatorId: true,
          pinnedCommentId: true,
        },
      })

      if (!pcListing) return ResourceError.pcListing.notFound()
      if (!pcListing.pinnedCommentId) return ResourceError.comment.notPinned()

      const canUnpin = await canManageCommentPins({
        prisma: ctx.prisma,
        userRole,
        userId,
        emulatorId: pcListing.emulatorId,
      })

      if (!canUnpin) return ResourceError.comment.noPermission('unpin')

      const previousPinnedId = pcListing.pinnedCommentId

      await ctx.prisma.pcListing.update({
        where: { id: pcListing.id },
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
        metadata: {
          pcListingId: pcListing.id,
        },
      })

      return { success: true }
    }),
})
