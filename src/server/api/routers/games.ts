import { PAGINATION } from '@/data/constants'
import { createGameCatalogService } from '@/features/games/catalog/server/game-catalog.service'
import { createGameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import {
  GameModerationResultSchema,
  BulkGameApprovalResultSchema,
  BulkGameRejectionResultSchema,
} from '@/features/games/moderation/shared/game-moderation.schemas'
import { createGameSearchService } from '@/features/games/search/server/game-search.service'
import {
  GameSearchResultsSchema,
  SearchGamesInputSchema,
} from '@/features/games/search/shared/game-search.schemas'
import { createTitleMatchService } from '@/features/games/title-match/server/title-match.service'
import {
  MatchTitlesSchema,
  TitleMatchesSchema,
} from '@/features/games/title-match/shared/title-match.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { EntityIdOutputSchema, MutationSuccessSchema } from '@/schemas/common'
import {
  ApproveGameSchema,
  ExistingGamesByNameAndSystemOutputSchema,
  ExistingGamesByTgdbIdOutputSchema,
  GameDetailsOutputSchema,
  GameStatsOutputSchema,
  GameUpdateOutputSchema,
  GamesListOutputSchema,
  PendingGamesOutputSchema,
  CheckExistingByTgdbIdsSchema,
  CheckExistingByNamesAndSystemsSchema,
  CreateGameSchema,
  DeleteGameSchema,
  GetGameByIdSchema,
  GetGamesSchema,
  GetPendingGamesSchema,
  UpdateGameSchema,
  BulkApproveGamesSchema,
  BulkRejectGamesSchema,
  FindSwitchTitleIdSchema,
  GetBestSwitchTitleIdSchema,
  GetSwitchGamesStatsSchema,
  FindThreeDsTitleIdSchema,
  GetBestThreeDsTitleIdSchema,
  GetThreeDsGamesStatsSchema,
  OverrideGameStatusSchema,
} from '@/schemas/game'
import {
  BestTitleIdOutputSchema,
  FindSwitchTitleIdOutputSchema,
  FindThreeDsTitleIdOutputSchema,
  GamesCacheStatsOutputSchema,
} from '@/schemas/gameLookup'
import {
  approveGamesProcedure,
  createTRPCRouter,
  editGamesProcedure,
  deleteGamesProcedure,
  protectedProcedure,
  publicProcedure,
  superAdminProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import { canSeeAdultGames } from '@/server/policies/game-visibility.policy'
import { GamesRepository } from '@/server/repositories/games.repository'
import {
  findTitleIdForGameName,
  getBestTitleIdMatch,
  getSwitchGamesStats,
} from '@/server/utils/switchGameSearch'
import {
  findThreeDsTitleIdForGameName,
  getBestThreeDsTitleIdMatch,
  getThreeDsGamesStats,
} from '@/server/utils/threeDsGameSearch'

export const gamesRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetGamesSchema)
    .output(GamesListOutputSchema)
    .query(({ ctx, input }) => {
      const isUnfilteredFirstPage = !input.search && input.offset === 0 && !input.page

      return new GamesRepository(ctx.prisma).list({
        ...input,
        limit: isUnfilteredFirstPage
          ? Math.min(input.limit, PAGINATION.LARGE_BATCH_SIZE)
          : input.limit,
        userRole: ctx.session?.user?.role,
        userId: ctx.session?.user?.id,
        showNsfw: canSeeAdultGames(ctx.session?.user),
      })
    }),

  search: publicProcedure
    .input(SearchGamesInputSchema)
    .output(GameSearchResultsSchema)
    .query(({ ctx, input }) =>
      createGameSearchService(ctx.prisma).search(input.query, canSeeAdultGames(ctx.session?.user)),
    ),

  matchTitles: approveGamesProcedure
    .input(MatchTitlesSchema)
    .output(TitleMatchesSchema)
    .query(({ ctx, input }) => createTitleMatchService(ctx.prisma).match(input.entries, true)),

  stats: viewStatisticsProcedure
    .output(GameStatsOutputSchema)
    .query(({ ctx }) => createGameCatalogService(ctx.prisma).stats()),

  byId: publicProcedure
    .input(GetGameByIdSchema)
    .output(GameDetailsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      const game = await repository.byId(input.id)

      if (!game || (game.isErotic && !canSeeAdultGames(ctx.session?.user))) {
        return ResourceError.game.notFound()
      }

      return game
    }),

  checkExistingByTgdbIds: publicProcedure
    .input(CheckExistingByTgdbIdsSchema)
    .output(ExistingGamesByTgdbIdOutputSchema)
    .query(({ ctx, input }) => createGameCatalogService(ctx.prisma).existingByTgdbIds(input)),

  checkExistingByNamesAndSystems: publicProcedure
    .input(CheckExistingByNamesAndSystemsSchema)
    .output(ExistingGamesByNameAndSystemOutputSchema)
    .query(({ ctx, input }) =>
      createGameCatalogService(ctx.prisma).existingByNamesAndSystems(
        createActorFromSession(ctx.session),
        input,
      ),
    ),

  create: protectedProcedure
    .input(CreateGameSchema)
    .output(EntityIdOutputSchema)
    .mutation(({ ctx, input }) =>
      createGameCatalogService(ctx.prisma).create(
        createActorFromSession(ctx.session),
        input,
        ctx.headers,
      ),
    ),

  update: editGamesProcedure
    .input(UpdateGameSchema)
    .output(GameUpdateOutputSchema)
    .mutation(({ ctx, input }) =>
      createGameCatalogService(ctx.prisma).update(createActorFromSession(ctx.session), input),
    ),

  updateOwnPendingGame: protectedProcedure
    .input(UpdateGameSchema)
    .output(GameUpdateOutputSchema)
    .mutation(({ ctx, input }) =>
      createGameCatalogService(ctx.prisma).updateOwnPending(
        createActorFromSession(ctx.session),
        input,
      ),
    ),

  delete: deleteGamesProcedure
    .input(DeleteGameSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) => createGameCatalogService(ctx.prisma).delete(input.id)),

  getPendingGames: approveGamesProcedure
    .input(GetPendingGamesSchema)
    .output(PendingGamesOutputSchema)
    .query(({ ctx, input }) => createGameCatalogService(ctx.prisma).listPending(input)),

  approveGame: approveGamesProcedure
    .input(ApproveGameSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await createGameModerationService(ctx.prisma).review(
        createActorFromSession(ctx.session),
        input,
      )
      return { status: game.status }
    }),

  bulkApproveGames: approveGamesProcedure
    .input(BulkApproveGamesSchema)
    .output(BulkGameApprovalResultSchema)
    .mutation(async ({ ctx, input }) => {
      const approvedCount = await createGameModerationService(ctx.prisma).approveMany(
        createActorFromSession(ctx.session),
        input.gameIds,
      )
      return {
        success: true,
        approvedCount,
        message: `Successfully approved ${approvedCount} game(s)`,
      }
    }),

  bulkRejectGames: approveGamesProcedure
    .input(BulkRejectGamesSchema)
    .output(BulkGameRejectionResultSchema)
    .mutation(async ({ ctx, input }) => {
      const rejectedCount = await createGameModerationService(ctx.prisma).rejectMany(
        createActorFromSession(ctx.session),
        input.gameIds,
      )
      return {
        success: true,
        rejectedCount,
        message: `Successfully rejected ${rejectedCount} game(s)`,
      }
    }),

  findSwitchTitleId: publicProcedure
    .input(FindSwitchTitleIdSchema)
    .output(FindSwitchTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName, maxResults } = input

      try {
        const results = await findTitleIdForGameName(gameName, maxResults)
        return {
          success: true,
          results,
          query: gameName,
          totalResults: results.length,
        }
      } catch (error) {
        console.error('Error finding Switch title ID:', error)
        return AppError.internalError('Failed to search for Switch title ID')
      }
    }),

  getBestSwitchTitleId: publicProcedure
    .input(GetBestSwitchTitleIdSchema)
    .output(BestTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName } = input

      try {
        const titleId = await getBestTitleIdMatch(gameName)
        return {
          success: true,
          titleId,
          query: gameName,
          found: titleId !== null,
        }
      } catch (error) {
        console.error('Error getting Switch title ID match:', error)
        return AppError.internalError('Failed to find Switch title ID match')
      }
    }),

  getSwitchGamesStats: publicProcedure
    .input(GetSwitchGamesStatsSchema)
    .output(GamesCacheStatsOutputSchema)
    .query(async () => {
      try {
        const stats = await getSwitchGamesStats()
        return {
          success: true,
          ...stats,
        }
      } catch (error) {
        console.error('Error getting Switch games stats:', error)
        return AppError.internalError('Failed to get Switch games statistics')
      }
    }),

  findThreeDsTitleId: publicProcedure
    .input(FindThreeDsTitleIdSchema)
    .output(FindThreeDsTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName, maxResults } = input

      try {
        const results = await findThreeDsTitleIdForGameName(gameName, maxResults)
        return {
          success: true,
          results,
          query: gameName,
          totalResults: results.length,
        }
      } catch (error) {
        console.error('Error finding 3DS title ID:', error)
        return AppError.internalError('Failed to search for 3DS title ID')
      }
    }),

  getBestThreeDsTitleId: publicProcedure
    .input(GetBestThreeDsTitleIdSchema)
    .output(BestTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName } = input

      try {
        const titleId = await getBestThreeDsTitleIdMatch(gameName)
        return {
          success: true,
          titleId,
          query: gameName,
          found: titleId !== null,
        }
      } catch (error) {
        console.error('Error getting 3DS title ID match:', error)
        return AppError.internalError('Failed to find 3DS title ID match')
      }
    }),

  getThreeDsGamesStats: publicProcedure
    .input(GetThreeDsGamesStatsSchema)
    .output(GamesCacheStatsOutputSchema)
    .query(async () => {
      try {
        const stats = await getThreeDsGamesStats()
        return {
          success: true,
          ...stats,
        }
      } catch (error) {
        console.error('Error getting 3DS games stats:', error)
        return AppError.internalError('Failed to get 3DS games statistics')
      }
    }),

  overrideStatus: superAdminProcedure
    .input(OverrideGameStatusSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await createGameModerationService(ctx.prisma).overrideStatus(
        createActorFromSession(ctx.session),
        input,
      )
      return { status: game.status }
    }),

  updateStatus: approveGamesProcedure
    .input(OverrideGameStatusSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await createGameModerationService(ctx.prisma).overrideStatus(
        createActorFromSession(ctx.session),
        input,
      )
      return { status: game.status }
    }),
})
