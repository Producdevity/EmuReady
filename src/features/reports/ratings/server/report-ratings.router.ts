import {
  GetReportRatingsSchema,
  ReportRatingsSchema,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { createReportRatingsService } from './report-ratings.service'

export const reportRatingsRouter = createTRPCRouter({
  counts: publicProcedure
    .input(GetReportRatingsSchema)
    .output(ReportRatingsSchema)
    .query(({ ctx, input }) =>
      createReportRatingsService(ctx.prisma).counts(input, ctx.session?.user?.showNsfw === true),
    ),
})
