import { HumanVerificationFields } from '@/features/human-verification/shared/schema'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { CreateHandheldReportSchema } from '@/features/reports/create/shared/report-create.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  HandheldReportEditFormSchema,
  UpdatedReportSchema,
  UpdateHandheldReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { GetHandheldReportsSchema } from '@/features/reports/list/shared/report-list-query.schemas'
import {
  CatalogStatisticsSchema,
  FeaturedHandheldReportsSchema,
  HandheldReportReviewDetailSchema,
  HandheldReportsPageSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { CreatedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { PerformanceScalesOutputSchema } from '@/schemas/performanceScale'
import { reportDetails, reportLists } from '@/server/api/reports-composition'
import { reportCoreProcedures } from '@/server/api/routers/reports/core-procedures'
import {
  createListingProcedure,
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { PerformanceScalesRepository } from '@/server/repositories/performance-scales.repository'
import { Prisma } from '@orm/client'

export const coreRouter = createTRPCRouter({
  ...reportCoreProcedures('handheld'),

  get: publicProcedure
    .input(GetHandheldReportsSchema)
    .output(HandheldReportsPageSchema)
    .query(({ ctx, input }) => {
      const { searchTerm, ...filters } = input
      return reportLists(ctx.prisma).handheldPage(
        { ...filters, search: searchTerm },
        reportViewer(ctx.session),
      )
    }),

  byId: publicProcedure
    .input(ReportIdSchema)
    .output(HandheldReportReviewDetailSchema)
    .query(({ ctx, input }) =>
      reportDetails(ctx.prisma).handheldForReview(input.id, reportViewer(ctx.session)),
    ),

  create: createListingProcedure
    .input(CreateHandheldReportSchema.extend(HumanVerificationFields))
    .output(CreatedReportSchema)
    .mutation(({ ctx, input }) => {
      const { humanVerificationToken, ...report } = input
      return createReportCreateService(ctx.prisma).create(
        { reportType: 'handheld', author: ctx.session.user, report },
        { token: humanVerificationToken, headers: ctx.headers },
      )
    }),

  performanceScales: publicProcedure.output(PerformanceScalesOutputSchema).query(({ ctx }) =>
    new PerformanceScalesRepository(ctx.prisma).list({
      sortField: 'rank',
      sortDirection: Prisma.SortOrder.asc,
    }),
  ),

  statistics: publicProcedure
    .output(CatalogStatisticsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).catalogCounts(ctx.session?.user?.showNsfw)),

  featured: publicProcedure
    .output(FeaturedHandheldReportsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).newest(reportViewer(ctx.session))),

  update: protectedProcedure
    .input(UpdateHandheldReportSchema)
    .output(UpdatedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportEditService(ctx.prisma).updateHandheld(input, ctx.session.user),
    ),

  getForUserEdit: protectedProcedure
    .input(ReportIdSchema)
    .output(HandheldReportEditFormSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).handheldEditForm(input.id, ctx.session.user),
    ),
})
