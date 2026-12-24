import {
  GetReportMuteSchema,
  ReportMuteStateSchema,
  SetReportMuteSchema,
} from '@/features/reports/mute/shared/report-mute.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { type ReportMuteServiceFactory } from './report-mute.service'

export function createReportMuteRouter(reportMutes: ReportMuteServiceFactory) {
  return createTRPCRouter({
    get: protectedProcedure
      .input(GetReportMuteSchema)
      .output(ReportMuteStateSchema)
      .query(({ ctx, input }) =>
        reportMutes(ctx.prisma, input.kind).get(input.reportId, {
          ...reportViewer(ctx.session),
          id: ctx.session.user.id,
        }),
      ),

    set: protectedProcedure
      .input(SetReportMuteSchema)
      .output(ReportMuteStateSchema)
      .mutation(({ ctx, input }) =>
        reportMutes(ctx.prisma, input.kind).set(input, {
          ...reportViewer(ctx.session),
          id: ctx.session.user.id,
        }),
      ),
  })
}
