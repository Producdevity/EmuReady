import { type RouterOutput } from '@/types/trpc'
import {
  canModerateUser,
  hasPermission,
  type PermissionKey,
  PERMISSIONS,
  roleIncludesRole,
} from '@/utils/permission-system'
import { Role } from '@orm'

export type AdminUser = RouterOutput['users']['get']['users'][number]
type Viewer = RouterOutput['users']['me']

export function getUserActions(viewer: Viewer | undefined, user: AdminUser) {
  const may = (permission: PermissionKey) => hasPermission(viewer?.permissions, permission)
  const isSelf = viewer?.id === user.id
  const canModify = user.role !== Role.SUPER_ADMIN || may(PERMISSIONS.MODIFY_SUPER_ADMIN_USERS)

  return {
    canChangeRole: may(PERMISSIONS.CHANGE_USER_ROLES) && canModify,
    canChangeBadges: may(PERMISSIONS.MANAGE_BADGES),
    canBan:
      !user.isBanned &&
      !isSelf &&
      may(PERMISSIONS.MANAGE_USER_BANS) &&
      roleIncludesRole(viewer?.role, Role.MODERATOR) &&
      canModerateUser(viewer?.role, user.role),
    canDelete: may(PERMISSIONS.MANAGE_USERS) && !isSelf && canModify,
  }
}
