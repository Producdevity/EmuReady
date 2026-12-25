import * as z from 'zod'

export const GAME_SEARCH_MIN_LENGTH = 2
export const GAME_SEARCH_MAX_LENGTH = 100

export const SearchGamesInputSchema = z.object({
  query: z.string().trim().min(GAME_SEARCH_MIN_LENGTH).max(GAME_SEARCH_MAX_LENGTH),
})

export const GameSearchResultsSchema = z.object({
  games: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      imageUrl: z.string().nullable(),
      boxartUrl: z.string().nullable(),
      bannerUrl: z.string().nullable(),
      systemName: z.string(),
      reportCount: z.number().int(),
    }),
  ),
  /** How many games match, not only the ones above. */
  total: z.number().int(),
})
