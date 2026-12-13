import { createTRPCRouter, publicProcedure, type TRPCContext } from '@/server/api/trpc'
import { createGameReportListService, type GameReportSession } from './game-report-list.service'
import {
  GameHandheldReportsPageSchema,
  GamePcReportsPageSchema,
  GameReportFacetsSchema,
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
  GetGameReportFacetsSchema,
} from '../shared/game-report-list.schemas'

function sessionOf(ctx: Pick<TRPCContext, 'session'>): GameReportSession {
  return {
    userId: ctx.session?.user?.id ?? null,
    role: ctx.session?.user?.role ?? null,
    showNsfw: ctx.session?.user?.showNsfw ?? false,
  }
}

export const gameReportsRouter = createTRPCRouter({
  facets: publicProcedure
    .input(GetGameReportFacetsSchema)
    .output(GameReportFacetsSchema)
    .query(({ ctx, input }) =>
      createGameReportListService(ctx.prisma).facets(input.gameId, sessionOf(ctx)),
    ),

  handheld: publicProcedure
    .input(GetGameHandheldReportsSchema)
    .output(GameHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createGameReportListService(ctx.prisma).handheld(input, sessionOf(ctx)),
    ),

  pc: publicProcedure
    .input(GetGamePcReportsSchema)
    .output(GamePcReportsPageSchema)
    .query(({ ctx, input }) => createGameReportListService(ctx.prisma).pc(input, sessionOf(ctx))),
})
