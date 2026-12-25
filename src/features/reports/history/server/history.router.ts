import {
  GetReportHistorySchema,
  LastReportsOutputSchema,
  ReportHistoryCountsOutputSchema,
  ReportHistoryOutputSchema,
} from '@/features/reports/history/shared/history.schemas'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { ReportHistoryRepository } from './history.repository'

export const reportHistoryRouter = createTRPCRouter({
  get: protectedProcedure
    .input(GetReportHistorySchema)
    .output(ReportHistoryOutputSchema)
    .query(({ ctx, input }) =>
      new ReportHistoryRepository(ctx.prisma).list(ctx.session.user.id, input),
    ),

  counts: protectedProcedure
    .output(ReportHistoryCountsOutputSchema)
    .query(({ ctx }) => new ReportHistoryRepository(ctx.prisma).counts(ctx.session.user.id)),

  lastReports: protectedProcedure
    .output(LastReportsOutputSchema)
    .query(({ ctx }) => new ReportHistoryRepository(ctx.prisma).lastReports(ctx.session.user.id)),
})
