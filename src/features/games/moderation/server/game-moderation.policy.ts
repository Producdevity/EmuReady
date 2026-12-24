import { AppError } from '@/lib/errors'
import { requireUserActor, type Actor, type UserActor } from '@/server/auth/actor'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function requireGameStatusOverride(actor: Actor): UserActor {
  const user = requireUserActor(actor)
  if (roleIncludesRole(user.role, Role.SUPER_ADMIN)) return user
  if (hasPermission(user.permissions, PERMISSIONS.APPROVE_GAMES)) return user
  return AppError.insufficientPermissions(PERMISSIONS.APPROVE_GAMES)
}
