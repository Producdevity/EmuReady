import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'

export const UserBanSortField = z.enum(['bannedAt', 'expiresAt', 'isActive', 'reason'])
export type UserBanSortField = z.output<typeof UserBanSortField>

export const UserBanStatus = z.enum(['active', 'permanent', 'temporary', 'expired', 'lifted'])
export type UserBanStatus = z.output<typeof UserBanStatus>

export const CreateUserBanSchema = z.object({
  userId: z.uuid(),
  reason: z.string().min(1).max(500),
  notes: z.string().optional(),
  expiresAt: z.date().optional(),
  nullifyVotes: z.boolean().default(false),
})

export const UpdateUserBanSchema = z.object({
  id: z.uuid(),
  reason: z.string().min(1).max(500).optional(),
  notes: z.string().optional(),
  expiresAt: z.date().optional(),
  isActive: z.boolean().optional(),
})

export const LiftUserBanSchema = z.object({
  id: z.uuid(),
  notes: z.string().optional(),
})

export const GetUserBansSchema = z
  .object({
    search: z.string().optional(),
    isActive: z.boolean().optional(),
    status: UserBanStatus.optional(),
    sortField: UserBanSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetUserBanByIdSchema = z.object({
  id: z.uuid(),
})

export const CheckUserBanStatusSchema = z.object({
  userId: z.uuid(),
})

export const GetUserBanReportsSchema = z.object({
  userId: z.uuid(),
})

export const DeleteUserBanSchema = z.object({
  id: z.uuid(),
})
