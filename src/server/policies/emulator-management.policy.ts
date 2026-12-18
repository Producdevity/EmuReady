import { type VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { hasRolePermission } from '@/utils/permissions'
import { type Role, Role as Roles } from '@orm'

export async function canManageEmulator(
  user: { id: string; role: Role },
  emulatorId: string,
  developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
): Promise<boolean> {
  if (hasRolePermission(user.role, Roles.MODERATOR)) return true
  return developers.isVerified(user.id, emulatorId)
}
