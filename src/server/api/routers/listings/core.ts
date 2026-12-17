import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { toHandheldVerification } from '@/features/reports/developer-verification/server/developer-verification.mappers'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  HandheldDeveloperVerificationSchema,
  VerificationRemovedSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  HandheldReportEditFormSchema,
  ReportEditAccessSchema,
  UpdatedReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { listViewer } from '@/features/reports/list/server/report-list.service'
import {
  CatalogStatisticsSchema,
  FeaturedHandheldReportsSchema,
  HandheldReportReviewDetailSchema,
  HandheldReportsPageSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import {
  CreatedReportSchema,
  DeletedReportSchema,
  ReportIdSchema,
} from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VoteHandheldReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import {
  CreateListingSchema,
  GetListingByIdSchema,
  GetListingForUserEditSchema,
  GetListingsSchema,
  UnverifyListingSchema,
  UpdateListingUserSchema,
  VerifyListingSchema,
} from '@/schemas/listing'
import { PerformanceScalesOutputSchema } from '@/schemas/performanceScale'
import {
  authorProcedure,
  createListingProcedure,
  createTRPCRouter,
  developerProcedure,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { reportDetails, reportLists } from '@/server/api/utils/report-reads'
import { reportVotes } from '@/server/api/utils/report-votes'
import { PerformanceScalesRepository } from '@/server/repositories/performance-scales.repository'

export const coreRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetListingsSchema)
    .output(HandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      reportLists(ctx.prisma).handheldPage(
        {
          systemIds: input.systemIds ?? undefined,
          deviceIds: input.deviceIds ?? undefined,
          socIds: input.socIds ?? undefined,
          emulatorIds: input.emulatorIds ?? undefined,
          performanceIds: input.performanceIds ?? undefined,
          search: input.searchTerm ?? undefined,
          approvalStatus: input.approvalStatus ?? undefined,
          myListings: input.myListings ?? undefined,
          page: input.page,
          limit: input.limit,
          sortField: input.sortField,
          sortDirection: input.sortDirection,
        },
        listViewer(ctx.session),
      ),
    ),

  byId: publicProcedure
    .input(GetListingByIdSchema)
    .output(HandheldReportReviewDetailSchema)
    .query(({ ctx, input }) =>
      reportDetails(ctx.prisma).handheldForReview(input.id, listViewer(ctx.session)),
    ),

  create: createListingProcedure
    .input(CreateListingSchema)
    .output(CreatedReportSchema)
    .mutation(({ ctx, input }) => {
      const { humanVerificationToken, ...report } = input
      return createReportCreateService(ctx.prisma).create(
        { reportType: 'handheld', author: ctx.session.user, report },
        { token: humanVerificationToken, headers: ctx.headers },
      )
    }),

  delete: protectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportDeleteService(ctx.prisma).delete(
        { reportType: 'handheld', reportId: input.id },
        ctx.session.user,
      ),
    ),

  vote: protectedProcedure
    .input(VoteHandheldReportSchema)
    .output(ReportVoteResultSchema)
    .mutation(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'handheld').vote(
        { reportId: input.listingId, value: input.value },
        ctx.session.user.id,
      ),
    ),

  performanceScales: publicProcedure
    .output(PerformanceScalesOutputSchema)
    .query(({ ctx }) =>
      new PerformanceScalesRepository(ctx.prisma).list({ sortField: 'rank', sortDirection: 'asc' }),
    ),

  statistics: publicProcedure
    .output(CatalogStatisticsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).catalogCounts()),

  featured: publicProcedure
    .output(FeaturedHandheldReportsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).newest(listViewer(ctx.session))),

  canEdit: protectedProcedure
    .input(GetListingForUserEditSchema)
    .output(ReportEditAccessSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).handheldAccess(input.id, ctx.session.user),
    ),

  update: authorProcedure
    .input(UpdateListingUserSchema)
    .output(UpdatedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportEditService(ctx.prisma).updateHandheld(input, ctx.session.user),
    ),

  getForUserEdit: protectedProcedure
    .input(GetListingForUserEditSchema)
    .output(HandheldReportEditFormSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).handheldEditForm(input.id, ctx.session.user),
    ),

  verifyListing: developerProcedure
    .input(VerifyListingSchema)
    .output(HandheldDeveloperVerificationSchema)
    .mutation(async ({ ctx, input }) => {
      const verification = await createDeveloperVerificationService(ctx.prisma).verify({
        reportType: 'handheld',
        reportId: input.listingId,
        actorId: ctx.session.user.id,
        notes: input.notes,
      })
      return toHandheldVerification(verification)
    }),

  unverifyListing: protectedProcedure
    .input(UnverifyListingSchema)
    .output(VerificationRemovedSchema)
    .mutation(async ({ ctx, input }) => {
      await createDeveloperVerificationService(ctx.prisma).unverify({
        reportType: 'handheld',
        reportId: input.listingId,
        actorId: ctx.session.user.id,
      })
      return { message: 'Verification removed successfully' }
    }),
})
