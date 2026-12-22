import {
  DeleteReportSchema,
  DeletionNoticeOutputSchema,
  ErasedReportSchema,
  RestoredReportSchema,
} from '@/features/reports/delete/shared/report-delete.schemas'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  DeveloperVerificationSchema,
  RemoveDeveloperVerificationSchema,
  VerificationRemovedSchema,
  VerifyReportSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import { ReportEditAccessSchema } from '@/features/reports/edit/shared/report-edit.schemas'
import { DeletedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VoteReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import { type ListingType } from '@/schemas/common'
import { reportDeletion, reportVotes } from '@/server/api/reports-composition'
import { developerProcedure, protectedProcedure, publicProcedure } from '@/server/api/trpc'

export function reportCoreProcedures(reportType: ListingType) {
  return {
    delete: protectedProcedure
      .input(DeleteReportSchema)
      .output(DeletedReportSchema)
      .mutation(({ ctx, input }) =>
        reportDeletion(ctx.prisma).delete(
          { reportType, reportId: input.id },
          ctx.session.user,
          input,
        ),
      ),

    restore: protectedProcedure
      .input(ReportIdSchema)
      .output(RestoredReportSchema)
      .mutation(({ ctx, input }) =>
        reportDeletion(ctx.prisma).restore({ reportType, reportId: input.id }, ctx.session.user),
      ),

    erase: protectedProcedure
      .input(ReportIdSchema)
      .output(ErasedReportSchema)
      .mutation(({ ctx, input }) =>
        reportDeletion(ctx.prisma).erase({ reportType, reportId: input.id }, ctx.session.user),
      ),

    deletionNotice: publicProcedure
      .input(ReportIdSchema)
      .output(DeletionNoticeOutputSchema)
      .query(({ ctx, input }) =>
        reportDeletion(ctx.prisma).noticeForAuthor(
          { reportType, reportId: input.id },
          ctx.session?.user?.id,
        ),
      ),

    vote: protectedProcedure
      .input(VoteReportSchema)
      .output(ReportVoteResultSchema)
      .mutation(({ ctx, input }) =>
        reportVotes(ctx.prisma, reportType).vote(input, ctx.session.user),
      ),

    canEdit: protectedProcedure
      .input(ReportIdSchema)
      .output(ReportEditAccessSchema)
      .query(({ ctx, input }) =>
        createReportEditService(ctx.prisma).access(reportType, input.id, ctx.session.user),
      ),

    verify: developerProcedure
      .input(VerifyReportSchema)
      .output(DeveloperVerificationSchema)
      .mutation(({ ctx, input }) =>
        createDeveloperVerificationService(ctx.prisma).verify({
          reportType,
          reportId: input.reportId,
          actorId: ctx.session.user.id,
          notes: input.notes,
        }),
      ),

    removeVerification: protectedProcedure
      .input(RemoveDeveloperVerificationSchema)
      .output(VerificationRemovedSchema)
      .mutation(async ({ ctx, input }) => {
        await createDeveloperVerificationService(ctx.prisma).unverify({
          reportType,
          verificationId: input.verificationId,
          actorId: ctx.session.user.id,
          requestingUserRole: ctx.session.user.role,
        })
        return { message: 'Verification removed successfully' }
      }),
  }
}
