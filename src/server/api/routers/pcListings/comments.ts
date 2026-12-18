import {
  CommentThreadSchema,
  CommentVoteResultSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  PcCommentThreadSchema,
  PcReportCommentsSchema,
  PinPcCommentSchema,
  PinnedCommentResultSchema,
  ReportCommentSchema,
  ReportCommentIdSchema,
  UnpinnedCommentResultSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { CreatePcListingCommentSchema } from '@/schemas/pcListing'
import { pcReportComments } from '@/server/api/reports-composition'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'

export const commentsRouter = createTRPCRouter({
  create: protectedProcedure
    .input(CreatePcListingCommentSchema)
    .output(ReportCommentSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).create({
        reportId: input.pcListingId,
        content: input.content,
        actor: ctx.session.user,
        parentId: input.parentId,
        challengeMode: 'challenge',
        humanVerificationToken: input.humanVerificationToken,
        headers: ctx.headers,
      }),
    ),

  get: publicProcedure
    .input(PcCommentThreadSchema)
    .output(CommentThreadSchema)
    .query(({ ctx, input }) =>
      pcReportComments(ctx.prisma).thread(input.pcListingId, reportViewer(ctx.session), input),
    ),

  edit: protectedProcedure
    .input(EditReportCommentSchema)
    .output(ReportCommentSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).edit({ ...input, actor: ctx.session.user }),
    ),

  delete: protectedProcedure
    .input(ReportCommentIdSchema)
    .output(DeletedCommentSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).delete({ ...input, actor: ctx.session.user }),
    ),

  vote: protectedProcedure
    .input(VoteReportCommentSchema)
    .output(CommentVoteResultSchema)
    .mutation(({ ctx, input }) => pcReportComments(ctx.prisma).vote(input, ctx.session.user)),

  pinComment: protectedProcedure
    .input(PinPcCommentSchema)
    .output(PinnedCommentResultSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).pin({
        reportId: input.pcListingId,
        commentId: input.commentId,
        replaceExisting: input.replaceExisting,
        actor: ctx.session.user,
      }),
    ),

  unpinComment: protectedProcedure
    .input(PcReportCommentsSchema)
    .output(UnpinnedCommentResultSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).unpin({ reportId: input.pcListingId, actor: ctx.session.user }),
    ),
})
