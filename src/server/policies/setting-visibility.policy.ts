import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'
import type { VisibilityContext } from '@/server/repositories/types'

/** Owners and moderators always see a profile list, whatever the owner's setting says. */
export function bypassesSettingVisibility(ownerId: string, ctx: VisibilityContext | undefined) {
  return (
    ctx?.requestingUserId === ownerId || roleIncludesRole(ctx?.requestingUserRole, Role.MODERATOR)
  )
}
