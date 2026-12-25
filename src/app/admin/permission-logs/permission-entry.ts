import * as z from 'zod'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { formatCountLabel } from '@/utils/text'
import { PermissionActionType } from '@orm'

type PermissionLog = RouterOutput['permissionLogs']['get']['logs'][number]

export const PERMISSION_ACTION_NAMES: Record<PermissionActionType, string> = {
  [PermissionActionType.PERMISSION_CREATED]: 'Permission added',
  [PermissionActionType.PERMISSION_UPDATED]: 'Permission changed',
  [PermissionActionType.PERMISSION_DELETED]: 'Permission deleted',
  [PermissionActionType.ROLE_PERMISSION_ASSIGNED]: 'Allowed for a role',
  [PermissionActionType.ROLE_PERMISSION_REMOVED]: 'Removed from a role',
  [PermissionActionType.USER_ROLE_CHANGED]: 'Role of a user changed',
}

/** A deleted permission is only left in the stored data, and a bulk change only has its size. */
const MetadataSchema = z.object({
  deletedPermission: z.object({ label: z.string() }).optional(),
  permissionIds: z.array(z.string()).optional(),
})

function getSubject(log: Pick<PermissionLog, 'permission' | 'metadata'>) {
  if (log.permission) return log.permission.label
  const { data } = MetadataSchema.safeParse(log.metadata)
  if (data?.deletedPermission) return data.deletedPermission.label
  return data?.permissionIds
    ? formatCountLabel('permission', data.permissionIds.length)
    : 'a permission'
}

/** Says what happened, for example "Allowed Delete games". */
export function getPermissionLogTitle(
  log: Pick<PermissionLog, 'action' | 'permission' | 'metadata' | 'targetRole'>,
) {
  const subject = getSubject(log)
  switch (log.action) {
    case PermissionActionType.PERMISSION_CREATED:
      return `Added the permission ${subject}`
    case PermissionActionType.PERMISSION_UPDATED:
      return `Changed the permission ${subject}`
    case PermissionActionType.PERMISSION_DELETED:
      return `Deleted the permission ${subject}`
    case PermissionActionType.ROLE_PERMISSION_ASSIGNED:
      return `Allowed ${subject}`
    case PermissionActionType.ROLE_PERMISSION_REMOVED:
      return `Removed ${subject}`
    case PermissionActionType.USER_ROLE_CHANGED:
      return log.targetRole
        ? `Gave a user the role ${formatUserRole(log.targetRole)}`
        : 'Changed the role of a user'
  }
}
