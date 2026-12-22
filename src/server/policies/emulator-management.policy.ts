import { type VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { roleIncludesRole } from '@/utils/permission-system'
import { type Role, Role as Roles } from '@orm'

export async function canManageEmulator(
  user: { id: string; role: Role },
  emulatorId: string,
  developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
): Promise<boolean> {
  if (roleIncludesRole(user.role, Roles.MODERATOR)) return true
  return developers.isVerified(user.id, emulatorId)
}
