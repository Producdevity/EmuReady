import { Role } from '@orm'

export function hasRolePermission(userRole?: Role | null, requiredRole?: Role): boolean {
  if (!userRole) return false
  if (!requiredRole) return true

  const roles: Role[] = [
    Role.USER,
    Role.AUTHOR,
    Role.DEVELOPER,
    Role.MODERATOR,
    Role.ADMIN,
    Role.SUPER_ADMIN,
  ]
  const userRoleIndex = roles.indexOf(userRole)
  const requiredRoleIndex = roles.indexOf(requiredRole)

  return userRoleIndex >= requiredRoleIndex
}

export function canEditComment(
  userRole?: Role,
  commentUserId?: string,
  currentUserId?: string,
): boolean {
  if (!currentUserId || !commentUserId) return false
  // Moderators and above can edit any comment
  if (hasRolePermission(userRole, Role.MODERATOR)) return true
  // Users can edit their own comments
  return commentUserId === currentUserId
}

export function canDeleteComment(
  userRole?: Role,
  commentUserId?: string,
  currentUserId?: string,
): boolean {
  if (!currentUserId || !commentUserId) return false
  // Moderators and above can delete any comment (for offensive/inappropriate content)
  if (hasRolePermission(userRole, Role.MODERATOR)) return true
  // Users can delete their own comments
  return commentUserId === currentUserId
}

export function isModerator(userRole?: Role | null): boolean {
  if (!userRole) return false
  return hasRolePermission(userRole, Role.MODERATOR)
}
