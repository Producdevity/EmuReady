import { ResourceError } from '@/lib/errors'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm/client'

const BAN_ACTION_RULES = {
  create: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModerator },
  update: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModeratorToUpdate },
  lift: { role: Role.MODERATOR, refuse: ResourceError.userBan.requiresModeratorToLift },
  archive: { role: Role.ADMIN, refuse: ResourceError.userBan.requiresModeratorToDelete },
}

export function assertBanActionRole(role: Role, action: keyof typeof BAN_ACTION_RULES) {
  const rule = BAN_ACTION_RULES[action]
  if (!hasRolePermission(role, rule.role)) rule.refuse()
}
