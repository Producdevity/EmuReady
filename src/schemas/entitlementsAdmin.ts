import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { EntitlementSource, EntitlementStatus, Prisma } from '@orm'

export const EntitlementSortField = z.enum([
  'grantedAt',
  'revokedAt',
  'source',
  'status',
  'userEmail',
  'userName',
])
export type EntitlementSortField = z.output<typeof EntitlementSortField>

export const ListEntitlementsByUserSchema = z.object({
  userId: z.uuid(),
})

const EntitlementSourceEnum = z.enum(EntitlementSource)
const EntitlementStatusEnum = z.enum(EntitlementStatus)

export const ListEntitlementsSchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    source: EntitlementSourceEnum.optional(),
    status: EntitlementStatusEnum.optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(20),
    sortField: EntitlementSortField.optional().default('grantedAt'),
    sortDirection: SortDirectionSchema.optional().default(Prisma.SortOrder.desc),
  })
  .superRefine(refinePaginationOffset)

export const EntitlementsStatsSchema = z.object({})
