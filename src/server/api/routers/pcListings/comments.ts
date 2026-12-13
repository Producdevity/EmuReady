import { createPcReportVotesService } from '@/features/reports/pc-reports/server/pc-report-votes.service'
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
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { logAudit } from '@/server/services/audit.service'
import { ReportCommentService } from '@/server/services/report-comment.service'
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
    return new ReportCommentService(ctx.prisma).editPc({ ...input, actor: ctx.session.user })
  }),

  delete: protectedProcedure
    .input(DeletePcListingCommentSchema)
    .mutation(async ({ ctx, input }) => {
      return new ReportCommentService(ctx.prisma).deletePc({ ...input, actor: ctx.session.user })
    }),

  vote: protectedProcedure
    .input(VotePcListingCommentSchema)
    .mutation(({ ctx, input }) =>
      createPcReportVotesService(ctx.prisma, createUserBlockService(ctx.prisma)).voteOnComment(
        input,
        ctx.session.user.id,
      ),
    ),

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
