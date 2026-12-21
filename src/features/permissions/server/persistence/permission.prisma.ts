import { type z } from 'zod'
import { type GetAllPermissionsSchema } from '@/schemas/permission'
import { Prisma } from '@orm/client'

const ASSIGNER_SELECT = { id: true, name: true, email: true } as const

export const PERMISSION_ROLES_INCLUDE = {
  rolePermissions: { select: { role: true } },
} satisfies Prisma.PermissionInclude

export const PERMISSION_LIST_INCLUDE = {
  ...PERMISSION_ROLES_INCLUDE,
  _count: { select: { rolePermissions: true } },
} satisfies Prisma.PermissionInclude

export const PERMISSION_ROLE_COUNT_INCLUDE = {
  _count: { select: { rolePermissions: true } },
} satisfies Prisma.PermissionInclude

export const PERMISSION_DETAIL_INCLUDE = {
  rolePermissions: {
    select: {
      role: true,
      assignedAt: true,
      assignedByUser: { select: ASSIGNER_SELECT },
    },
  },
} satisfies Prisma.PermissionInclude

export const ROLE_PERMISSION_LIST_INCLUDE = {
  permission: {
    select: {
      id: true,
      key: true,
      label: true,
      description: true,
      category: true,
      isSystem: true,
    },
  },
  assignedByUser: { select: ASSIGNER_SELECT },
} satisfies Prisma.RolePermissionInclude

export const ROLE_PERMISSION_WITH_PERMISSION_INCLUDE = {
  permission: true,
} satisfies Prisma.RolePermissionInclude

export const PERMISSION_KEY_SELECT = {
  id: true,
  key: true,
} satisfies Prisma.PermissionSelect

export const ROLE_PERMISSION_PERMISSION_ID_SELECT = {
  permissionId: true,
} satisfies Prisma.RolePermissionSelect

export const ROLE_PERMISSION_LIST_ORDER_BY = [
  { role: Prisma.SortOrder.asc },
  { permission: { category: Prisma.SortOrder.asc } },
  { permission: { label: Prisma.SortOrder.asc } },
] satisfies Prisma.RolePermissionOrderByWithRelationInput[]

export const PERMISSION_MATRIX_ORDER_BY = [
  { category: Prisma.SortOrder.asc },
  { label: Prisma.SortOrder.asc },
] satisfies Prisma.PermissionOrderByWithRelationInput[]

type PermissionsInput = z.output<typeof GetAllPermissionsSchema>

export type PermissionListFilter = Pick<
  PermissionsInput,
  'search' | 'category' | 'includeSystemOnly'
>

export type PermissionSortField = NonNullable<PermissionsInput['sortField']>

export function permissionListWhere(filter: PermissionListFilter): Prisma.PermissionWhereInput {
  return {
    ...(filter.search
      ? {
          OR: [
            { label: { contains: filter.search, mode: Prisma.QueryMode.insensitive } },
            { key: { contains: filter.search, mode: Prisma.QueryMode.insensitive } },
            { description: { contains: filter.search, mode: Prisma.QueryMode.insensitive } },
          ],
        }
      : {}),
    ...(filter.category ? { category: filter.category } : {}),
    ...(filter.includeSystemOnly === undefined ? {} : { isSystem: filter.includeSystemOnly }),
  }
}

export function permissionListOrderBy(
  sortField: PermissionSortField,
  sortDirection: Prisma.SortOrder,
): Prisma.PermissionOrderByWithRelationInput {
  return { [sortField]: sortDirection }
}
