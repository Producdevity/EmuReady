import {
  GameAnswerSchema,
  GetGameAnswerSchema,
} from '@/features/reports/game-reports/shared/game-answer.schemas'
import {
  GameReportFacetsSchema,
  GetGameReportFacetsSchema,
} from '@/features/reports/game-reports/shared/game-facets.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { type GameAnswerServiceFactory } from './game-answer.service'
import { type GameReportFacetsServiceFactory } from './game-report-facets.service'

export function createGameReportsRouter(
  gameReportFacets: GameReportFacetsServiceFactory,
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
        gameReportFacets(ctx.prisma).facets(input.gameId, reportViewer(ctx.session)),
      ),
  })
}
