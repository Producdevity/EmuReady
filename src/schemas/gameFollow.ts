import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'

export const FollowGameSchema = z.object({
  gameId: z.uuid(),
})

export const UnfollowGameSchema = z.object({
  gameId: z.uuid(),
})

export const IsFollowingGameSchema = z.object({
  gameId: z.uuid(),
})

export const GetBulkGameFollowStatusesSchema = z.object({
  gameIds: z.array(z.uuid()).min(1).max(50),
})

export const GetFollowedGamesSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
    systemId: z.uuid().optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetGameFollowCountsSchema = z.object({
  userId: z.uuid(),
})

const HiddenFollowsSchema = z.object({ visibility: z.literal('hidden') })

export const GameFollowStatusOutputSchema = z.object({ isFollowing: z.boolean() })

export const BulkGameFollowStatusesOutputSchema = z.object({
  statuses: z.record(z.string(), z.boolean()),
})

export const FollowedGamesOutputSchema = z.discriminatedUnion('visibility', [
  HiddenFollowsSchema,
  z.object({
    visibility: z.literal('visible'),
    items: z.array(
      z.object({
        id: z.string(),
        createdAt: z.date(),
        game: z.object({
          id: z.string(),
          title: z.string(),
          imageUrl: z.string().nullable(),
          system: z.object({ id: z.string(), name: z.string(), key: z.string().nullable() }),
          _count: z.object({ listings: z.number(), pcListings: z.number() }),
        }),
      }),
    ),
    pagination: PaginationResultSchema,
  }),
])

export const GameFollowCountOutputSchema = z.discriminatedUnion('visibility', [
  HiddenFollowsSchema,
  z.object({
    visibility: z.literal('visible'),
    counts: z.object({ followedGames: z.number() }),
  }),
])
