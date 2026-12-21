import { AppError } from '@/lib/errors'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm/client'

// Permissions come only from role assignments, so without these nobody could restore them.
const SUPER_ADMIN_REQUIRED_KEYS: readonly string[] = [
  PERMISSIONS.ACCESS_ADMIN_PANEL,
  PERMISSIONS.MANAGE_PERMISSIONS,
]

export function assertRoleKeepsPermissionAdmin(role: Role, removedKeys: readonly string[]) {
  if (role !== Role.SUPER_ADMIN) return
  if (removedKeys.some((key) => SUPER_ADMIN_REQUIRED_KEYS.includes(key))) {
    AppError.forbidden('Super admins must keep the permissions to manage permissions')
  }
}
