import {
  SearchGameImagesSchema,
  SearchGamesSchema,
  GetGameImagesSchema,
  GetGameImageUrlsSchema,
  TgdbGameImagesByGameOutputSchema,
  TgdbGameImagesOutputSchema,
  TgdbGameImageUrlsOutputSchema,
  TgdbPlatformsOutputSchema,
  TgdbSearchGamesOutputSchema,
} from '@/schemas/tgdb'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import * as tgdb from '@/server/tgdb'
import { type GameImageOption } from '@/types/tgdb'

export const mobileTgdbRouter = createMobileTRPCRouter({
  searchGameImages: mobilePublicProcedure
    .input(SearchGameImagesSchema)
    .output(TgdbGameImagesByGameOutputSchema)
    .query(async ({ input }) => {
      const result = await tgdb.searchGameImages(input.query, input.systemKey)

      const serializedResult: Record<string, GameImageOption[]> = {}
      result.forEach((images, gameId) => {
        serializedResult[gameId.toString()] = images
      })

      return serializedResult
    }),

  searchGames: mobilePublicProcedure
    .input(SearchGamesSchema)
    .output(TgdbSearchGamesOutputSchema)
    .query(async ({ input }) => {
      return tgdb.searchGames(input.query, input.systemKey, input.page)
    }),

  getGameImageUrls: mobilePublicProcedure
    .input(GetGameImageUrlsSchema)
    .output(TgdbGameImageUrlsOutputSchema)
    .query(async ({ input }) => tgdb.getGameImageUrls(input.gameId)),

  getGameImages: mobilePublicProcedure
    .input(GetGameImagesSchema)
    .output(TgdbGameImagesOutputSchema)
    .query(async (opts) => tgdb.getGameImages(opts.input.gameIds)),

  getPlatforms: mobilePublicProcedure
    .output(TgdbPlatformsOutputSchema)
    .query(async () => tgdb.getPlatforms()),
})
