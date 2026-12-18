import {
  CommentThreadSchema,
  CommentVoteResultSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  HandheldCommentThreadSchema,
  HandheldReportCommentsSchema,
  PinHandheldCommentSchema,
  PinnedCommentResultSchema,
  ReportCommentSchema,
  ReportCommentIdSchema,
  UnpinnedCommentResultSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { CreateCommentSchema } from '@/schemas/listing'
import { handheldReportComments } from '@/server/api/reports-composition'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'

export const commentsRouter = createTRPCRouter({
  create: protectedProcedure
    .input(CreateCommentSchema)
    .output(ReportCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).create({
        reportId: input.listingId,
        content: input.content,
        actor: ctx.session.user,
        parentId: input.parentId,
        challengeMode: 'challenge',
        humanVerificationToken: input.humanVerificationToken,
        headers: ctx.headers,
      }),
    ),

  getSorted: publicProcedure
    .input(HandheldCommentThreadSchema)
    .output(CommentThreadSchema)
    .query(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).thread(input.listingId, reportViewer(ctx.session), input),
    ),

  edit: protectedProcedure
    .input(EditReportCommentSchema)
    .output(ReportCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).edit({ ...input, actor: ctx.session.user }),
    ),

  delete: protectedProcedure
    .input(ReportCommentIdSchema)
    .output(DeletedCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).delete({ ...input, actor: ctx.session.user }),
    ),

  vote: protectedProcedure
    .input(VoteReportCommentSchema)
    .output(CommentVoteResultSchema)
    .mutation(({ ctx, input }) => handheldReportComments(ctx.prisma).vote(input, ctx.session.user)),

  pinComment: protectedProcedure
    .input(PinHandheldCommentSchema)
    .output(PinnedCommentResultSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).pin({
        reportId: input.listingId,
        commentId: input.commentId,
        replaceExisting: input.replaceExisting,
        actor: ctx.session.user,
      }),
    ),

  unpinComment: protectedProcedure
    .input(HandheldReportCommentsSchema)
    .output(UnpinnedCommentResultSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).unpin({
        reportId: input.listingId,
        actor: ctx.session.user,
      }),
    ),
})
