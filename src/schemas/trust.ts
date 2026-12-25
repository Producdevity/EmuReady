import * as z from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { TrustAction } from '@orm'

export const TrustLogSortField = z.enum(['createdAt', 'action', 'weight', 'user.trustScore'])
export type TrustLogSortField = z.output<typeof TrustLogSortField>

export const GetTrustLogsSchema = z
  .object({
    page: z.number().int().positive().default(1),
    limit: z.number().int().positive().max(100).default(20),
    sortField: TrustLogSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    search: z.string().min(1).optional(),
    action: z.enum(TrustAction).optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetTrustStatsSchema = z.object({})

export const RunMonthlyActiveBonusSchema = z.object({})

export const ManualTrustAdjustmentSchema = z.object({
  userId: z.uuid(),
  adjustment: z.number().int().min(-1000).max(1000),
  reason: z.string().min(1).max(500),
})

export const GetUserTrustInfoSchema = z.object({
  userId: z.uuid(),
})

const TrustLevelSchema = z.object({ name: z.string(), minScore: z.number().int() })

export const TrustLevelsOutputSchema = z.array(TrustLevelSchema)

export const MyTrustInfoOutputSchema = z.object({
  trustScore: z.number().int(),
  trustLevel: TrustLevelSchema,
})

export const UserTrustInfoOutputSchema = MyTrustInfoOutputSchema.extend({
  userName: z.string().nullable(),
})
