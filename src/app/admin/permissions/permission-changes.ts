import { groupBy } from 'remeda'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { PermissionCategory, Role } from '@orm'

export type MatrixPermission =
  RouterOutput['permissions']['getPermissionMatrix']['permissions'][number]

export const GROUP_NAMES: Record<PermissionCategory, string> = {
  [PermissionCategory.CONTENT]: 'Content',
  [PermissionCategory.MODERATION]: 'Moderation',
  [PermissionCategory.USER_MANAGEMENT]: 'Users',
  [PermissionCategory.SYSTEM]: 'System',
}

const GROUP_ORDER = Object.values(PermissionCategory)

/** Only the switches that differ from what is stored, by role and permission. */
export type PermissionChanges = ReadonlyMap<string, PermissionChange>

export interface PermissionChange {
  role: Role
  permissionId: string
  label: string
  isAllowed: boolean
}

const getChangeKey = (role: Role, permissionId: string) => `${role}:${permissionId}`

export function isAllowed(changes: PermissionChanges, permission: MatrixPermission, role: Role) {
  return changes.get(getChangeKey(role, permission.id))?.isAllowed ?? permission.roles[role]
}

export function isChanged(changes: PermissionChanges, permission: MatrixPermission, role: Role) {
  return changes.has(getChangeKey(role, permission.id))
}

/** Switching back to what is stored takes the change away. */
export function toggleChange(
  changes: PermissionChanges,
  permission: MatrixPermission,
  role: Role,
): PermissionChanges {
  const key = getChangeKey(role, permission.id)
  const next = new Map(changes)
  if (next.has(key)) next.delete(key)
  else {
    next.set(key, {
      role,
      permissionId: permission.id,
      label: permission.label,
      isAllowed: !permission.roles[role],
    })
  }
  return next
}

export function withoutChange(changes: PermissionChanges, change: PermissionChange) {
  const next = new Map(changes)
  next.delete(getChangeKey(change.role, change.permissionId))
  return next
}

/** Without its own permissions nobody could give them back to the highest role. */
export const isLocked = (permission: MatrixPermission, role: Role) =>
  permission.isSystem && role === Role.SUPER_ADMIN

export function filterPermissions(
  permissions: readonly MatrixPermission[],
  filter: { search: string; group: PermissionCategory | null },
) {
  const words = filter.search.trim().toLowerCase()
  return permissions.filter(
    (permission) =>
      (!filter.group || permission.category === filter.group) &&
      [permission.label, permission.key, permission.description].some((text) =>
        text?.toLowerCase().includes(words),
      ),
  )
}

export function groupPermissions(permissions: readonly MatrixPermission[]) {
  const groups = groupBy(permissions, (permission) => permission.category ?? 'OTHER')
  return [
    ...GROUP_ORDER.map((group) => ({ name: GROUP_NAMES[group], permissions: groups[group] ?? [] })),
    { name: 'Other', permissions: groups.OTHER ?? [] },
  ].filter((group) => group.permissions.length > 0)
}

export const getRoleNames = (permission: MatrixPermission) =>
  ROLE_HIERARCHY.filter((role) => permission.roles[role]).map((role) => formatUserRole(role))
