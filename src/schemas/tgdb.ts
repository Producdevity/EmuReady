import * as z from 'zod'
import { refinePaginationOffset } from '@/schemas/pagination'
import { TGDB_GAME_IMAGE_TYPES } from '@/types/tgdb'

const TGDB_GAMES_PER_PAGE = 20

export const SearchGameImagesSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  systemKey: z.string().nullable().optional(),
})

export const SearchGamesSchema = z
  .object({
    query: z.string().min(1, 'Search query is required'),
    systemKey: z.string().nullable().optional(),
    page: z.number().int().min(1).default(1),
  })
  .superRefine((input, context) =>
    refinePaginationOffset({ page: input.page, limit: TGDB_GAMES_PER_PAGE }, context),
  )

export const GetGameImagesSchema = z.object({
  gameIds: z.array(z.number()).min(1, 'At least one game ID is required'),
})

export const GetGameImageUrlsSchema = z.object({
  gameId: z.number().positive(),
})

const TgdbImageBaseUrlSchema = z.object({
  original: z.string(),
  small: z.string(),
  thumb: z.string(),
  cropped_center_thumb: z.string(),
  medium: z.string(),
  large: z.string(),
})

const TgdbImageSchema = z.object({
  id: z.number(),
  type: z.string(),
  side: z.string().nullish(),
  filename: z.string(),
  resolution: z.string().nullish(),
})

const TgdbPlatformSchema = z.object({
  id: z.number(),
  name: z.string(),
  alias: z.string(),
  icon: z.string().nullish(),
  console: z.string().nullish(),
  controller: z.string().nullish(),
  developer: z.string().nullish(),
  overview: z.string().nullish(),
})

const TgdbGameSchema = z.object({
  id: z.number(),
  game_title: z.string(),
  release_date: z.string().nullish(),
  platform: z.number().nullish(),
  players: z.number().nullish(),
  overview: z.string().nullish(),
  last_updated: z.string().nullish(),
  rating: z.string().nullish(),
  coop: z.string().nullish(),
  youtube: z.string().nullish(),
  os: z.string().nullish(),
  processor: z.string().nullish(),
  ram: z.string().nullish(),
  hdd: z.string().nullish(),
  video: z.string().nullish(),
  sound: z.string().nullish(),
  developers: z.array(z.number()).nullish(),
  genres: z.array(z.number()).nullish(),
  publishers: z.array(z.number()).nullish(),
  alternates: z.array(z.string()).nullish(),
})

const TgdbGameImageOptionSchema = z.object({
  id: z.string(),
  url: z.string(),
  type: z.enum(TGDB_GAME_IMAGE_TYPES),
  source: z.enum(['tgdb', 'custom']),
  gameId: z.number(),
  gameName: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
})

export const TgdbGameImagesByGameOutputSchema = z.record(
  z.string(),
  z.array(TgdbGameImageOptionSchema),
)

export const TgdbSearchGamesOutputSchema = z.object({
  data: z.object({ count: z.number(), games: z.array(TgdbGameSchema) }),
  include: z
    .object({
      boxart: z
        .object({
          base_url: TgdbImageBaseUrlSchema,
          data: z.record(z.string(), z.array(TgdbImageSchema)),
        })
        .optional(),
      platform: z.object({ data: z.record(z.string(), TgdbPlatformSchema) }).optional(),
    })
    .optional(),
})

export const TgdbGameImageUrlsOutputSchema = z.object({
  boxartUrl: z.string().optional(),
  bannerUrl: z.string().optional(),
})

export const TgdbGameImagesOutputSchema = z.object({
  data: z.object({
    count: z.number(),
    base_url: TgdbImageBaseUrlSchema,
    images: z.record(z.string(), z.array(TgdbImageSchema)),
  }),
})

export const TgdbPlatformsOutputSchema = z.object({
  data: z.object({ count: z.number(), platforms: z.record(z.string(), TgdbPlatformSchema) }),
})

export type TgdbSearchGamesOutput = z.output<typeof TgdbSearchGamesOutputSchema>
export type TgdbGame = TgdbSearchGamesOutput['data']['games'][number]
