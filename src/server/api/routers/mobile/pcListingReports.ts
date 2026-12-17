import {
  CreatePcFlagSchema,
  FlagCreatedSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { createMobileTRPCRouter, mobileProtectedProcedure } from '@/server/api/mobileContext'
import { reportFlags } from '@/server/api/utils/report-flags'

export const mobilePcListingReportsRouter = createMobileTRPCRouter({
  create: mobileProtectedProcedure
    .input(CreatePcFlagSchema)
    .output(FlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'pc').create(
        { reportId: input.pcListingId, reason: input.reason, description: input.description },
        ctx.session.user.id,
      ),
    ),
})
