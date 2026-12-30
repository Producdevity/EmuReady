import { PAGINATION } from '@/data/constants'
import { createIgdbGameService } from '@/features/games/catalog/server/igdb-game.service'
import {
  AddedGamesSchema,
  AddedIgdbGameSchema,
  AddIgdbGameSchema,
  GameSubmissionBalanceSchema,
  IgdbGameRowsSchema,
  SearchIgdbGamesSchema,
} from '@/features/games/catalog/shared/igdb-game.schemas'
import { createTitleMatchService } from '@/features/games/title-match/server/title-match.service'
import {
  MatchTitlesSchema,
  TitleMatchesSchema,
} from '@/features/games/title-match/shared/title-match.schemas'
import { createBrowseGamesService } from '@/features/reports/games/server/browse-games.service'
import {
  BrowsedGamesSchema,
  BrowseGamesSchema,
  GameFilterCountsSchema,
  GameTitlesSchema,
  GetGameFilterCountsSchema,
  GetGameTitlesSchema,
} from '@/features/reports/games/shared/browse-games.schemas'
import { createReportVerdictService } from '@/features/reports/verdicts/server/report-verdict.service'
import {
  GetReportVerdictsSchema,
  ReportVerdictsSchema,
} from '@/features/reports/verdicts/shared/report-verdict.schemas'
import { AppError } from '@/lib/errors'
import {
  BestSteamAppIdOutputSchema,
  BestTitleIdOutputSchema,
  FindSteamAppIdOutputSchema,
  FindSwitchTitleIdOutputSchema,
  FindThreeDsTitleIdOutputSchema,
  GamesCacheStatsOutputSchema,
} from '@/schemas/gameLookup'
import {
  GameMobileListSchema,
  GameMobileSchema,
  GetGameByIdSchema,
  GetGamesResponseSchema,
  GetGamesSchema,
  SearchGamesSchema,
  FindSwitchTitleIdMobileSchema,
  GetBestSwitchTitleIdMobileSchema,
  GetSwitchGamesStatsMobileSchema,
  FindThreeDsTitleIdMobileSchema,
  GetBestThreeDsTitleIdMobileSchema,
  GetThreeDsGamesStatsMobileSchema,
  FindSteamAppIdMobileSchema,
  GetBestSteamAppIdMobileSchema,
  GetSteamGamesStatsMobileSchema,
  BatchBySteamAppIdsSchema,
  BatchBySteamAppIdsResponseSchema,
} from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { createActorFromSession } from '@/server/auth/actor'
import { canSeeAdultGames } from '@/server/policies/game-visibility.policy'
import { GamesRepository } from '@/server/repositories/games.repository'
import { lookupGamesBySteamAppIds } from '@/server/services/steam-batch-lookup.service'
import {
  findSteamAppIdForGameName,
  getBestSteamAppIdMatch,
  getSteamGamesStats,
} from '@/server/utils/steamGameSearch'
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

export const mobileGamesRouter = createMobileTRPCRouter({
  /**
   * Get games with search and filtering
   */
  get: mobilePublicProcedure
    .input(GetGamesSchema)
    .output(GetGamesResponseSchema)
    .query(async ({ ctx, input }) => {
      return createBrowseGamesService(ctx.prisma).mobilePage(
        input,
        ctx.session?.user?.showNsfw === true,
      )
    }),

  /**
   * Games in a chosen order, of one or more systems. With a device, those rated on it come first
   */
  browse: mobilePublicProcedure
    .input(BrowseGamesSchema)
    .output(BrowsedGamesSchema)
    .query(({ ctx, input }) =>
      createBrowseGamesService(ctx.prisma).page(input, ctx.session?.user?.showNsfw === true),
    ),

  /**
   * The number of games per system, in all and by their rating on the device
   */
  filterCounts: mobilePublicProcedure
    .input(GetGameFilterCountsSchema)
    .output(GameFilterCountsSchema)
    .query(({ ctx, input }) =>
      createBrowseGamesService(ctx.prisma).filterCounts(
        input,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  /**
   * The titles of all games of the systems, so that an app can match a user's files without sending their names
   */
  titles: mobilePublicProcedure
    .input(GetGameTitlesSchema)
    .output(GameTitlesSchema)
    .query(({ ctx, input }) =>
      createBrowseGamesService(ctx.prisma).titles(input, ctx.session?.user?.showNsfw === true),
    ),

  /**
   * Get popular games
   */
  getPopularGames: mobilePublicProcedure.output(GameMobileListSchema).query(async ({ ctx }) => {
    const { games } = await createBrowseGamesService(ctx.prisma).mobilePage(
      { limit: PAGINATION.DEFAULT_LIMIT },
      ctx.session?.user?.showNsfw === true,
    )
    return games
  }),

  /**
   * Search games
   */
  searchGames: mobilePublicProcedure
    .input(SearchGamesSchema)
    .output(GameMobileListSchema)
    .query(async ({ ctx, input }) => {
      const { games } = await createBrowseGamesService(ctx.prisma).mobilePage(
        { search: input.query, limit: PAGINATION.DEFAULT_LIMIT },
        ctx.session?.user?.showNsfw === true,
      )
      return games
    }),

  /**
   * Get game by ID
   */
  byId: mobilePublicProcedure
    .input(GetGameByIdSchema)
    .output(GameMobileSchema.nullable())
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      return repository.byIdMobile(input.id, canSeeAdultGames(ctx.session?.user))
    }),

  /**
   * Verdict per game from approved reports: on the device, else on its SoC (Handheld), on the CPU (PC), or across all hardware
   */
  verdicts: mobilePublicProcedure
    .input(GetReportVerdictsSchema)
    .output(ReportVerdictsSchema)
    .query(({ ctx, input }) =>
      createReportVerdictService(ctx.prisma).verdicts(input, ctx.session?.user?.showNsfw === true),
    ),

  /**
   * Games that may be behind each of many titles, such as the names of a user's files. The caller
   * decides which one it is. Send it with POST.
   */
  matchTitles: mobilePublicProcedure
    .input(MatchTitlesSchema)
    .output(TitleMatchesSchema)
    .query(({ ctx, input }) =>
      createTitleMatchService(ctx.prisma).match(
        input.entries,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  /**
   * Games on IGDB with this title, and which of them EmuReady already has
   */
  searchIgdb: mobileProtectedProcedure
    .input(SearchIgdbGamesSchema)
    .output(IgdbGameRowsSchema)
    .query(({ ctx, input }) =>
      createIgdbGameService(ctx.prisma).search(createActorFromSession(ctx.session), input),
    ),

  /**
   * Add a game from IGDB. A game that EmuReady already has is returned as it is
   */
  addFromIgdb: mobileProtectedProcedure
    .input(AddIgdbGameSchema)
    .output(AddedIgdbGameSchema)
    .mutation(({ ctx, input }) =>
      createIgdbGameService(ctx.prisma).add(createActorFromSession(ctx.session), input),
    ),

  /**
   * Whether the signed-in user can add a game, and how many reports they need before that
   */
  submissionBalance: mobileProtectedProcedure
    .output(GameSubmissionBalanceSchema)
    .query(({ ctx }) =>
      createIgdbGameService(ctx.prisma).submissionBalance(createActorFromSession(ctx.session)),
    ),

  /**
   * The games the signed-in user added, with their approval status
   */
  addedByMe: mobileProtectedProcedure
    .output(AddedGamesSchema)
    .query(({ ctx }) =>
      createIgdbGameService(ctx.prisma).addedByMe(createActorFromSession(ctx.session)),
    ),

  /**
   * Find Nintendo Switch title IDs by game name (fuzzy search)
   */
  findSwitchTitleId: mobilePublicProcedure
    .input(FindSwitchTitleIdMobileSchema)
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

  /**
   * Get the best matching Nintendo Switch title ID for a game name
   */
  getBestSwitchTitleId: mobilePublicProcedure
    .input(GetBestSwitchTitleIdMobileSchema)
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

  /**
   * Get Nintendo Switch games cache statistics
   */
  getSwitchGamesStats: mobilePublicProcedure
    .input(GetSwitchGamesStatsMobileSchema)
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

  /**
   * Find Nintendo 3DS title IDs by game name (fuzzy search)
   */
  findThreeDsTitleId: mobilePublicProcedure
    .input(FindThreeDsTitleIdMobileSchema)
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

  /**
   * Get the best matching Nintendo 3DS title ID for a game name
   */
  getBestThreeDsTitleId: mobilePublicProcedure
    .input(GetBestThreeDsTitleIdMobileSchema)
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

  /**
   * Get Nintendo 3DS games cache statistics
   */
  getThreeDsGamesStats: mobilePublicProcedure
    .input(GetThreeDsGamesStatsMobileSchema)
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

  /**
   * Find Steam App IDs by game name (fuzzy search)
   */
  findSteamAppId: mobilePublicProcedure
    .input(FindSteamAppIdMobileSchema)
    .output(FindSteamAppIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName, maxResults } = input

      try {
        const results = await findSteamAppIdForGameName(gameName, maxResults)
        return {
          success: true,
          results,
          query: gameName,
          totalResults: results.length,
        }
      } catch (error) {
        console.error('Error finding Steam App ID:', error)
        return AppError.internalError('Failed to search for Steam App ID')
      }
    }),

  /**
   * Get the best matching Steam App ID for a game name
   */
  getBestSteamAppId: mobilePublicProcedure
    .input(GetBestSteamAppIdMobileSchema)
    .output(BestSteamAppIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName } = input

      try {
        const appId = await getBestSteamAppIdMatch(gameName)
        return {
          success: true,
          appId,
          query: gameName,
          found: appId !== null,
        }
      } catch (error) {
        console.error('Error getting Steam App ID match:', error)
        return AppError.internalError('Failed to find Steam App ID match')
      }
    }),

  /**
   * Get Steam games cache statistics
   */
  getSteamGamesStats: mobilePublicProcedure
    .input(GetSteamGamesStatsMobileSchema)
    .output(GamesCacheStatsOutputSchema)
    .query(async () => {
      try {
        const stats = await getSteamGamesStats()
        return {
          success: true,
          ...stats,
        }
      } catch (error) {
        console.error('Error getting Steam games stats:', error)
        return AppError.internalError('Failed to get Steam games statistics')
      }
    }),

  /**
   * Batch lookup games by Steam App IDs
   * Optimized for large batches (up to 1000 Steam App IDs)
   * Returns games with their listings filtered by emulator if specified
   * Results cached for 15 minutes to optimize repeated queries
   */
  batchBySteamAppIds: mobilePublicProcedure
    .input(BatchBySteamAppIdsSchema)
    .output(BatchBySteamAppIdsResponseSchema)
    .query(async ({ ctx, input }) => {
      return lookupGamesBySteamAppIds(input, {
        prisma: ctx.prisma,
        showNsfw: ctx.session?.user?.showNsfw ?? false,
        viewerId: ctx.viewerId ?? undefined,
      })
    }),
})
