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
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import * as tgdb from '@/server/tgdb'
import { type GameImageOption } from '@/types/tgdb'

export const tgdbRouter = createTRPCRouter({
  searchGameImages: publicProcedure
    .input(SearchGameImagesSchema)
    .output(TgdbGameImagesByGameOutputSchema)
    .query(async ({ input }) => {
      const result = await tgdb.searchGameImages(input.query, input.systemKey)

      // Convert Map to a plain object for serialization
      const serializedResult: Record<string, GameImageOption[]> = {}
      result.forEach((images, gameId) => {
        serializedResult[gameId.toString()] = images
      })

      return serializedResult
    }),

  searchGames: publicProcedure
    .input(SearchGamesSchema)
    .output(TgdbSearchGamesOutputSchema)
    .query(async ({ input }) => {
      // Just return the search results with boxart included - no additional API calls
      return tgdb.searchGames(input.query, input.systemKey, input.page)
    }),

  // New endpoint for getting banner images when a game is selected
  getGameImageUrls: publicProcedure
    .input(GetGameImageUrlsSchema)
    .output(TgdbGameImageUrlsOutputSchema)
    .query(async ({ input }) => tgdb.getGameImageUrls(input.gameId)),

  getGameImages: publicProcedure
    .input(GetGameImagesSchema)
    .output(TgdbGameImagesOutputSchema)
    .query(async (opts) => tgdb.getGameImages(opts.input.gameIds)),

  getPlatforms: publicProcedure
    .output(TgdbPlatformsOutputSchema)
    .query(async () => tgdb.getPlatforms()),
})
