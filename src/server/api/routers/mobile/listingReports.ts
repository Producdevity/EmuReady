import {
  AuthorFlagCheckSchema,
  CreateHandheldFlagSchema,
  FlagCreatedSchema,
  FlaggedAuthorSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { flaggedAuthors, reportFlags } from '@/server/api/utils/report-flags'

export const mobileListingReportsRouter = createMobileTRPCRouter({
  create: mobileProtectedProcedure
    .input(CreateHandheldFlagSchema)
    .output(FlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'handheld').create(
        { reportId: input.listingId, reason: input.reason, description: input.description },
        ctx.session.user.id,
      ),
    ),

  /** Whether a user's reports have been flagged, so the app can show a warning. */
  checkUserHasReports: mobilePublicProcedure
    .input(FlaggedAuthorSchema)
    .output(AuthorFlagCheckSchema)
    .query(({ ctx, input }) => flaggedAuthors(ctx.prisma).check(input.userId)),
})
