import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { refinePaginationOffset } from '@/schemas/pagination'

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
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
    systemId: z.uuid().optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetGameFollowCountsSchema = z.object({
  userId: z.uuid(),
})
