import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import {
  DriverResultsSchema,
  GetDriverResultsSchema,
} from '@/features/reports/verdicts/shared/report-verdict.schemas'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { driverResults } from '@/server/api/reports-composition'

export const mobileDriversRouter = createMobileTRPCRouter({
  /**
   * Latest public Handheld Report per person and driver on this chip and emulator.
   * Match the exact source and filename, or system. Unidentified drivers are omitted.
   */
  results: mobilePublicProcedure
    .input(GetDriverResultsSchema)
    .output(DriverResultsSchema)
    .query(({ ctx, input }) => driverResults(ctx.prisma, input, reportViewer(ctx.session))),
})
