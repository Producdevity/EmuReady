import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { AuditAction, AuditEntityType } from '@orm'

export const AuditLogSortField = z.enum([
  'createdAt',
  'action',
  'entityType',
  'actorId',
  'targetUserId',
])

export const GetAuditLogsSchema = z
  .object({
    search: z.string().optional(),
    action: z.enum(AuditAction).optional(),
    entityType: z.enum(AuditEntityType).optional(),
    actorId: z.uuid().optional(),
    targetUserId: z.uuid().optional(),
    sortField: AuditLogSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
    dateFrom: z.iso.datetime().optional(),
    dateTo: z.iso.datetime().optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetAuditLogByIdSchema = z.object({ id: z.uuid() })
