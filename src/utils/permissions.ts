import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function canEditComment(
  userRole?: Role,
  commentUserId?: string,
  currentUserId?: string,
): boolean {
  if (!currentUserId || !commentUserId) return false
  if (roleIncludesRole(userRole, Role.MODERATOR)) return true
  return commentUserId === currentUserId
}

export function canDeleteComment(
  userRole?: Role,
  commentUserId?: string,
  currentUserId?: string,
): boolean {
  if (!currentUserId || !commentUserId) return false
  if (roleIncludesRole(userRole, Role.MODERATOR)) return true
  return commentUserId === currentUserId
}
