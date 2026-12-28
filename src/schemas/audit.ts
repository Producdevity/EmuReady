import { z } from 'zod'
import { LOOKUP_PAGINATION, PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { AuditAction, AuditEntityType, Prisma } from '@orm'

export const AuditLogSortField = z.enum([
  'createdAt',
  'action',
  'entityType',
  'actorId',
  'targetUserId',
])
export type AuditLogSortField = z.output<typeof AuditLogSortField>

export const GetAuditLogsSchema = z
  .object({
    search: z.string().optional(),
    action: z.enum(AuditAction).optional(),
    entityType: z.enum(AuditEntityType).optional(),
    actorId: z.uuid().optional(),
    targetUserId: z.uuid().optional(),
    sortField: AuditLogSortField.default('createdAt'),
    sortDirection: SortDirectionSchema.default(Prisma.SortOrder.desc),
    page: z.number().int().min(1).default(1),
    limit: z
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(LOOKUP_PAGINATION.DEFAULT_LIMIT),
    dateFrom: z.iso.datetime().optional(),
    dateTo: z.iso.datetime().optional(),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetAuditLogByIdSchema = z.object({ id: z.uuid() })
