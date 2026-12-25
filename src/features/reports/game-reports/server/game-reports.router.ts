import {
  GameAnswerSchema,
  GetGameAnswerSchema,
} from '@/features/reports/game-reports/shared/game-answer.schemas'
import {
  GameHandheldReportsPageSchema,
  GamePcReportsPageSchema,
  GameReportFacetsSchema,
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
  GetGameReportFacetsSchema,
} from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { type GameAnswerServiceFactory } from './game-answer.service'
import { type GameReportListServiceFactory } from './game-report-list.service'

export function createGameReportsRouter(
  gameReportLists: GameReportListServiceFactory,
  gameAnswers: GameAnswerServiceFactory,
) {
  return createTRPCRouter({
    answer: publicProcedure
      .input(GetGameAnswerSchema)
      .output(GameAnswerSchema)
      .query(({ ctx, input }) => gameAnswers(ctx.prisma).answer(input, reportViewer(ctx.session))),

    facets: publicProcedure
      .input(GetGameReportFacetsSchema)
      .output(GameReportFacetsSchema)
      .query(({ ctx, input }) =>
        gameReportLists(ctx.prisma).facets(input.gameId, reportViewer(ctx.session)),
      ),

    handheld: publicProcedure
      .input(GetGameHandheldReportsSchema)
      .output(GameHandheldReportsPageSchema)
      .query(({ ctx, input }) =>
        gameReportLists(ctx.prisma).handheld(input, reportViewer(ctx.session)),
      ),

    pc: publicProcedure
      .input(GetGamePcReportsSchema)
      .output(GamePcReportsPageSchema)
      .query(({ ctx, input }) => gameReportLists(ctx.prisma).pc(input, reportViewer(ctx.session))),
  })
}
