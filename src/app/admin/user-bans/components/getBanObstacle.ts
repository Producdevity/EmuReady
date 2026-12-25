import { type AdminUser } from '@/app/admin/users/user'
import { getUserName } from '@/app/admin/utils/user-name'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { canBanUser } from '@/utils/permission-system'

/** Why the viewer cannot ban this user, as the server would answer. */
export function getBanObstacle(
  viewer: RouterOutput['users']['me'] | undefined,
  user: AdminUser,
): string | null {
  const name = getUserName(user)
  if (user.isBanned) return `${name} is already banned.`
  if (viewer?.id === user.id) return 'You cannot ban yourself.'
  if (viewer && !canBanUser(viewer.role, user.role)) {
    return `You cannot ban ${name}, who has the role ${formatUserRole(user.role)}.`
  }
  return null
}
