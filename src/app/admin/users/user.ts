import { type RouterOutput } from '@/types/trpc'
import { canBanUser, hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export type AdminUser = RouterOutput['users']['get']['users'][number]
type Viewer = RouterOutput['users']['me']

/** The buttons to offer. The server checks every action again. */
export function getUserActions(viewer: Viewer | undefined, user: AdminUser) {
  const may = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(viewer?.permissions, permission)
  const isSelf = viewer?.id === user.id

  return {
    canChangeRole:
      may(PERMISSIONS.CHANGE_USER_ROLES) &&
      (user.role !== Role.SUPER_ADMIN || may(PERMISSIONS.MODIFY_SUPER_ADMIN_USERS)),
    canChangeBadges: may(PERMISSIONS.MANAGE_BADGES),
    canBan:
      !user.isBanned &&
      !isSelf &&
      may(PERMISSIONS.MANAGE_USER_BANS) &&
      roleIncludesRole(viewer?.role, Role.MODERATOR) &&
      canBanUser(viewer?.role, user.role),
    canDelete: may(PERMISSIONS.MANAGE_USERS) && !isSelf,
  }
}
