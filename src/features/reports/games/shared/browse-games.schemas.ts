import { z } from 'zod'
import { RATING_COUNT } from '@/data/ratings'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts.schemas'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'

const MAX_SEARCH_LENGTH = 100
const MAX_SYSTEMS = 100

const RankSchema = z.number().int().min(1).max(RATING_COUNT)

const GameSortSchema = z.enum(['popular', 'newest', 'title'])
export type GameSort = z.output<typeof GameSortSchema>

export const BrowseGamesSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(MAX_SEARCH_LENGTH)
      .optional()
      .describe('Words in the title. The most similar titles come first, whatever `sort` says'),
    systemIds: z.array(z.uuid()).max(MAX_SYSTEMS).optional(),
    deviceId: z
      .uuid()
      .optional()
      .describe('Adds the rating on this device, and puts the games rated on it first'),
    worstRank: RankSchema.optional().describe(
      'Leaves out games rated worse on the device, or not at all. 1 is the best rating. Needs `deviceId`',
    ),
    sort: GameSortSchema.default('popular').describe(
      'popular: most approved Compatibility Reports. newest: newest report. title: A to Z, without the games on the device first',
    ),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .superRefine(refinePaginationOffset)
  .refine(({ worstRank, deviceId }) => worstRank === undefined || deviceId !== undefined, {
    path: ['worstRank'],
    error: 'worstRank needs a deviceId',
  })
  .prefault({})
export type BrowseGamesInput = z.output<typeof BrowseGamesSchema>

export const BrowsedGamesSchema = z.object({
  games: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      imageUrl: z.string().nullable(),
      boxartUrl: z.string().nullable(),
      system: z.object({ id: z.uuid(), name: z.string(), key: z.string().nullable() }),
      reportCount: z
        .number()
        .int()
        .nonnegative()
        .describe('Approved Compatibility Reports across all hardware'),
      rank: RankSchema.nullable().describe('The rating on the device. 1 is the best'),
    }),
  ),
  ratedCount: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .describe('The number of games rated on the device, which come first. Null in other orders'),
  pagination: PaginationResultSchema,
})
export type BrowsedGames = z.output<typeof BrowsedGamesSchema>

export const GetGameFilterCountsSchema = z
  .object({
    deviceId: z.uuid().optional(),
    search: z.string().trim().max(MAX_SEARCH_LENGTH).optional(),
  })
  .prefault({})
export type GameFilterCountsInput = z.output<typeof GetGameFilterCountsSchema>

export const GameFilterCountsSchema = z.object({
  systems: z
    .record(
      z.uuid(),
      z.object({
        total: z.number().int().nonnegative(),
        ratings: RatingCountsSchema.describe(
          'Games per rating on the chosen device or across all devices, best first',
        ),
      }),
    )
    .describe('By system ID'),
})
export type GameFilterCounts = z.output<typeof GameFilterCountsSchema>

export const GetGameTitlesSchema = z.object({
  systemIds: z.array(z.uuid()).min(1).max(MAX_SYSTEMS),
})
export type GameTitlesInput = z.output<typeof GetGameTitlesSchema>

export const GameTitlesSchema = z.object({
  games: z.array(
    z.object({
      id: z.uuid(),
      systemId: z.uuid(),
      title: z.string(),
      coverUrl: z
        .string()
        .nullable()
        .describe('The box art, or the other image of a game without box art'),
      reportCount: z
        .number()
        .int()
        .nonnegative()
        .describe('Approved Compatibility Reports across all hardware'),
    }),
  ),
})
export type GameTitles = z.output<typeof GameTitlesSchema>
