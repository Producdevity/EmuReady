import { ResourceError } from '@/lib/errors'
import { requireActorPermission, type Actor } from '@/server/auth/actor'
import { PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function assertCanManageCustomFields(
  actor: Actor,
  verifiedDevelopers: readonly { userId: string }[],
) {
  const user = requireActorPermission(actor, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
  if (
    !roleIncludesRole(user.role, Role.MODERATOR) &&
    !verifiedDevelopers.some((developer) => developer.userId === user.userId)
  ) {
    ResourceError.customField.canOnlyManageVerified()
  }
}
