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
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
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
  get: mobilePublicProcedure
    .input(GetGamesSchema)
    .output(GetGamesResponseSchema)
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      return repository.listMobile({
        ...input,
        showNsfw: ctx.session?.user?.showNsfw ?? false,
      })
    }),

  getPopularGames: mobilePublicProcedure.output(GameMobileListSchema).query(async ({ ctx }) => {
    const repository = new GamesRepository(ctx.prisma)
    return repository.listPopularMobile(ctx.session?.user?.showNsfw ?? false)
  }),

  searchGames: mobilePublicProcedure
    .input(SearchGamesSchema)
    .output(GameMobileListSchema)
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      return repository.listSearchMobile(input.query, ctx.session?.user?.showNsfw ?? false)
    }),

  byId: mobilePublicProcedure
    .input(GetGameByIdSchema)
    .output(GameMobileSchema.nullable())
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      return repository.byIdMobile(input.id)
    }),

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
