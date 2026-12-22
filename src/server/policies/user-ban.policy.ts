import { ResourceError } from '@/lib/errors'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'

const BAN_ACTION_RULES = {
  create: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModerator },
  update: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModeratorToUpdate },
  lift: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModeratorToLift },
  archive: { role: Role.ADMIN, refuse: ResourceError.userBan.requiresAdminToArchive },
}

export function assertBanActionRole(role: Role, action: keyof typeof BAN_ACTION_RULES) {
  const rule = BAN_ACTION_RULES[action]
  if (!roleIncludesRole(role, rule.role)) rule.refuse()
}
