import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { createGameReportListService } from './game-report-list.service'
import {
  GameHandheldReportsPageSchema,
  GamePcReportsPageSchema,
  GameReportFacetsSchema,
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
  GetGameReportFacetsSchema,
} from '../shared/game-report-list.schemas'

export const gameReportsRouter = createTRPCRouter({
  facets: publicProcedure
    .input(GetGameReportFacetsSchema)
    .output(GameReportFacetsSchema)
    .query(({ ctx, input }) =>
      createGameReportListService(ctx.prisma).facets(input.gameId, reportViewer(ctx.session)),
    ),

  handheld: publicProcedure
    .input(GetGameHandheldReportsSchema)
    .output(GameHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createGameReportListService(ctx.prisma).handheld(input, reportViewer(ctx.session)),
    ),

  pc: publicProcedure
    .input(GetGamePcReportsSchema)
    .output(GamePcReportsPageSchema)
    .query(({ ctx, input }) =>
      createGameReportListService(ctx.prisma).pc(input, reportViewer(ctx.session)),
    ),
})
