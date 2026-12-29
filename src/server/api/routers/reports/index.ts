import { FeaturedReportsSchema } from '@/features/reports/list/shared/report-list.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { reportLists } from '@/server/api/reports-composition'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'

export const reportsRouter = createTRPCRouter({
  featured: publicProcedure
    .output(FeaturedReportsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).featured(reportViewer(ctx.session))),
})
