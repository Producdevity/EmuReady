import { type z } from 'zod'
import { type GetPermissionLogsSchema } from '@/schemas/permission'
import { Prisma } from '@orm/client'

const ACTOR_SELECT = { id: true, name: true, email: true } as const

export const PERMISSION_LOG_LIST_INCLUDE = {
  user: { select: { ...ACTOR_SELECT, role: true } },
  permission: { select: { id: true, key: true, label: true, category: true } },
} satisfies Prisma.PermissionActionLogInclude

export const PERMISSION_LOG_DETAIL_INCLUDE = {
  user: { select: { ...ACTOR_SELECT, role: true } },
  permission: {
    select: { id: true, key: true, label: true, description: true, category: true },
  },
} satisfies Prisma.PermissionActionLogInclude

export const PERMISSION_LOG_RECENT_INCLUDE = {
  user: { select: ACTOR_SELECT },
  permission: { select: { key: true, label: true } },
} satisfies Prisma.PermissionActionLogInclude

export const PERMISSION_LOG_TIMELINE_INCLUDE = {
  user: { select: ACTOR_SELECT },
} satisfies Prisma.PermissionActionLogInclude

export const PERMISSION_LOG_USER_ACTIVITY_INCLUDE = {
  permission: { select: { id: true, key: true, label: true } },
} satisfies Prisma.PermissionActionLogInclude

type PermissionLogsInput = z.output<typeof GetPermissionLogsSchema>

export type PermissionLogFilter = Pick<
  PermissionLogsInput,
  'search' | 'userId' | 'action' | 'targetRole' | 'permissionId' | 'dateFrom' | 'dateTo'
>

export type PermissionLogSortField = NonNullable<PermissionLogsInput['sortField']>

export function permissionLogListWhere(
  filter: PermissionLogFilter,
): Prisma.PermissionActionLogWhereInput {
  const { userId, action, targetRole, permissionId, dateFrom, dateTo } = filter
  const search = filter.search?.trim()
  const matches = { contains: search, mode: Prisma.QueryMode.insensitive }
  return {
    ...(search
      ? {
          OR: [
            { user: { name: matches } },
            { user: { email: matches } },
            { permission: { label: matches } },
            { permission: { key: matches } },
          ],
        }
      : {}),
    ...(userId ? { userId } : {}),
    ...(action ? { action } : {}),
    ...(targetRole ? { targetRole } : {}),
    ...(permissionId ? { permissionId } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom && { gte: new Date(dateFrom) }),
            ...(dateTo && { lte: new Date(dateTo) }),
          },
        }
      : {}),
  }
}

export function permissionLogListOrderBy(
  sortField: PermissionLogSortField,
  sortDirection: Prisma.SortOrder,
): Prisma.PermissionActionLogOrderByWithRelationInput[] {
  return [{ [sortField]: sortDirection }, { id: sortDirection }]
}
