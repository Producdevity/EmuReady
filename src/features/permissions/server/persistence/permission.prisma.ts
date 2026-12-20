import { type Prisma, type PermissionCategory } from '@orm/client'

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

export const ROLE_PERMISSION_PERMISSION_ID_SELECT = {
  permissionId: true,
} satisfies Prisma.RolePermissionSelect

export const ROLE_PERMISSION_LIST_ORDER_BY = [
  { role: 'asc' },
  { permission: { category: 'asc' } },
  { permission: { label: 'asc' } },
] satisfies Prisma.RolePermissionOrderByWithRelationInput[]

export const PERMISSION_MATRIX_ORDER_BY = [
  { category: 'asc' },
  { label: 'asc' },
] satisfies Prisma.PermissionOrderByWithRelationInput[]

export interface PermissionListFilter {
  search?: string
  category?: PermissionCategory
  includeSystemOnly?: boolean
}

export function permissionListWhere(filter: PermissionListFilter): Prisma.PermissionWhereInput {
  return {
    ...(filter.search
      ? {
          OR: [
            { label: { contains: filter.search, mode: 'insensitive' } },
            { key: { contains: filter.search, mode: 'insensitive' } },
            { description: { contains: filter.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(filter.category ? { category: filter.category } : {}),
    ...(filter.includeSystemOnly === undefined ? {} : { isSystem: filter.includeSystemOnly }),
  }
}

export function permissionListOrderBy(
  sortField: 'label' | 'key' | 'category' | 'createdAt' | 'updatedAt',
  sortDirection: Prisma.SortOrder,
): Prisma.PermissionOrderByWithRelationInput {
  return { [sortField]: sortDirection }
}
