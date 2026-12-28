import { HumanVerificationFields } from '@/features/human-verification/shared/schema'
import {
  CommentThreadSchema,
  CommentVoteResultSchema,
  CreateReportCommentSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  GetCommentThreadSchema,
  PinnedCommentResultSchema,
  PinReportCommentSchema,
  ReportCommentIdSchema,
  ReportCommentSchema,
  UnpinnedCommentResultSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'
import { type ListingType } from '@/schemas/common'
import { reportComments } from '@/server/api/reports-composition'
import { protectedProcedure, publicProcedure } from '@/server/api/trpc'

export function reportCommentProcedures(reportType: ListingType) {
  return {
    getComments: publicProcedure
      .input(GetCommentThreadSchema)
      .output(CommentThreadSchema)
      .query(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).thread(
          input.reportId,
          reportViewer(ctx.session),
          input,
        ),
      ),

    createComment: protectedProcedure
      .input(CreateReportCommentSchema.extend(HumanVerificationFields))
      .output(ReportCommentSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).create({
          reportId: input.reportId,
          content: input.content,
          actor: ctx.session.user,
          parentId: input.parentId,
          challengeMode: 'challenge',
          humanVerificationToken: input.humanVerificationToken,
          headers: ctx.headers,
        }),
      ),

    updateComment: protectedProcedure
      .input(EditReportCommentSchema)
      .output(ReportCommentSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).edit({ ...input, actor: ctx.session.user }),
      ),

    deleteComment: protectedProcedure
      .input(ReportCommentIdSchema)
      .output(DeletedCommentSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).delete({ ...input, actor: ctx.session.user }),
      ),

    voteComment: protectedProcedure
      .input(VoteReportCommentSchema)
      .output(CommentVoteResultSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).vote(input, ctx.session.user),
      ),

    pinComment: protectedProcedure
      .input(PinReportCommentSchema)
      .output(PinnedCommentResultSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).pin({ ...input, actor: ctx.session.user }),
      ),

    unpinComment: protectedProcedure
      .input(ReportTargetSchema)
      .output(UnpinnedCommentResultSchema)
      .mutation(({ ctx, input }) =>
        reportComments(ctx.prisma, reportType).unpin({ ...input, actor: ctx.session.user }),
      ),
  }
}
