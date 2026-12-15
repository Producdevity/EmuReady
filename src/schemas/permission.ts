import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { Role, PermissionActionType } from '@orm'

export const PermissionSortField = z.enum(['label', 'key', 'category', 'createdAt', 'updatedAt'])

export const PermissionCategory = z.enum(['CONTENT', 'MODERATION', 'USER_MANAGEMENT', 'SYSTEM'])

export const GetAllPermissionsSchema = z
  .object({
    search: z.string().optional(),
    category: PermissionCategory.optional(),
    sortField: PermissionSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
    includeSystemOnly: z.boolean().optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const CreatePermissionSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z_]+$/, 'Key must only contain lowercase letters and underscores'),
  label: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  category: PermissionCategory,
  isSystem: z.boolean().default(false),
})

export const UpdatePermissionSchema = z.object({
  id: z.uuid(),
  label: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  category: PermissionCategory.optional(),
})

export const DeletePermissionSchema = z.object({
  id: z.uuid(),
})

export const GetPermissionByIdSchema = z.object({
  id: z.uuid(),
})

export const GetRolePermissionsSchema = z.object({
  role: z.enum(Role).optional(),
})

export const AssignPermissionToRoleSchema = z.object({
  role: z.enum(Role),
  permissionId: z.uuid(),
})

export const RemovePermissionFromRoleSchema = z.object({
  role: z.enum(Role),
  permissionId: z.uuid(),
})

export const BulkUpdateRolePermissionsSchema = z.object({
  role: z.enum(Role),
  permissionIds: z.array(z.uuid()),
})

export const PermissionLogSortField = z.enum(['createdAt', 'action', 'userId', 'targetRole'])

export const GetPermissionLogsSchema = z
  .object({
    userId: z.uuid().optional(),
    action: z.enum(PermissionActionType).optional(),
    targetRole: z.enum(Role).optional(),
    permissionId: z.uuid().optional(),
    sortField: PermissionLogSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.number().int().safe().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(20),
    dateFrom: z.iso.datetime().optional(),
    dateTo: z.iso.datetime().optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetPermissionMatrixSchema = z
  .object({
    includeSystemPermissions: z.boolean().default(true),
  })
  .optional()

export const BulkPermissionActionSchema = z.object({
  action: z.enum(['assign', 'remove']),
  rolePermissions: z.array(
    z.object({
      role: z.enum(Role),
      permissionId: z.uuid(),
    }),
  ),
})

export const GetPermissionLogByIdSchema = z.object({
  id: z.uuid(),
})

export const GetPermissionTimelineSchema = z.object({
  permissionId: z.uuid(),
  limit: z.number().int().min(1).max(100).default(50),
})

export const GetUserPermissionActivitySchema = z.object({
  userId: z.uuid(),
  limit: z.number().int().min(1).max(100).default(50),
})

export const ExportPermissionLogsSchema = z.object({
  format: z.enum(['csv', 'json']).default('csv'),
  dateFrom: z.iso.datetime().optional(),
  dateTo: z.iso.datetime().optional(),
  userId: z.uuid().optional(),
  action: z.enum(PermissionActionType).optional(),
})
