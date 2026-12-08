import { AppError } from '@/lib/errors'
import { requireUserActor, type Actor, type UserActor } from '@/server/auth/actor'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

// A super admin may override a game's status without the APPROVE_GAMES permission.
export function requireGameStatusOverride(actor: Actor): UserActor {
  const user = requireUserActor(actor)
  if (hasRolePermission(user.role, Role.SUPER_ADMIN)) return user
  if (hasPermission(user.permissions, PERMISSIONS.APPROVE_GAMES)) return user
  return AppError.insufficientPermissions(PERMISSIONS.APPROVE_GAMES)
}
