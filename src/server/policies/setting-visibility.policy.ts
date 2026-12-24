import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'
import type { VisibilityContext } from '@/server/repositories/types'

export function bypassesSettingVisibility(ownerId: string, ctx: VisibilityContext | undefined) {
  return (
    ctx?.requestingUserId === ownerId || roleIncludesRole(ctx?.requestingUserRole, Role.MODERATOR)
  )
}
