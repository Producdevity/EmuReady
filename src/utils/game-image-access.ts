import { Role } from '@orm'
import { hasPermission, PERMISSIONS, roleIncludesRole } from './permission-system'

interface User {
  role: Role
  permissions?: string[] | null
}

/** Everybody else has to use an address of a known image service. */
export function canUseAnyGameImageUrl(user: User): boolean {
  return (
    roleIncludesRole(user.role, Role.MODERATOR) ||
    hasPermission(user.permissions, PERMISSIONS.EDIT_GAMES) ||
    hasPermission(user.permissions, PERMISSIONS.MANAGE_GAMES)
  )
}
