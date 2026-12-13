import { CreatePcListingReportSchema } from '@/schemas/pcListing'
import { createMobileTRPCRouter, mobileProtectedProcedure } from '@/server/api/mobileContext'
import { ReportSubmissionService } from '@/server/services/report-submission.service'

export const mobilePcListingReportsRouter = createMobileTRPCRouter({
  create: mobileProtectedProcedure
    .input(CreatePcListingReportSchema)
    .mutation(async ({ ctx, input }) => {
      const report = await new ReportSubmissionService(ctx.prisma).createPcListingReport({
        pcListingId: input.pcListingId,
        reportedById: ctx.session.user.id,
        reason: input.reason,
        description: input.description,
      })

      return { id: report.id, success: true, message: 'Report submitted successfully' }
    }),
})
