import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { createReportMuteService } from './report-mute.service'
import {
  GetReportMuteSchema,
  ReportMuteSchema,
  ReportMuteStateSchema,
  SetReportMuteSchema,
} from '../shared/report-mute.schemas'

export const reportMuteRouter = createTRPCRouter({
  get: protectedProcedure
    .input(GetReportMuteSchema)
    .output(ReportMuteStateSchema)
    .query(({ ctx, input }) =>
      createReportMuteService(ctx.prisma, input.kind).get(input.reportId, {
        ...reportViewer(ctx.session),
        id: ctx.session.user.id,
      }),
    ),

  set: protectedProcedure
    .input(SetReportMuteSchema)
    .output(ReportMuteSchema)
    .mutation(({ ctx, input }) =>
      createReportMuteService(ctx.prisma, input.kind).set(input, {
        ...reportViewer(ctx.session),
        id: ctx.session.user.id,
      }),
    ),
})
