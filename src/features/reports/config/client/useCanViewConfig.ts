import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function useCanViewConfig(
  emulator: { id: string; name: string },
  viewer: { role: Role } | null | undefined,
): boolean {
  const hasConfigFile = findEmulatorConfigType(emulator.name) !== null
  const isAdmin = roleIncludesRole(viewer?.role, Role.ADMIN)
  const isDeveloper = roleIncludesRole(viewer?.role, Role.DEVELOPER)
  const developerQuery = api.users.isVerifiedDeveloper.useQuery(
    { emulatorId: emulator.id },
    { enabled: hasConfigFile && isDeveloper && !isAdmin, staleTime: CACHE_DURATIONS.MEDIUM },
  )

  return hasConfigFile && (isAdmin || (isDeveloper && developerQuery.data === true))
}
