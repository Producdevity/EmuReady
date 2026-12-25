import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

/** The emulator with whether the viewer may manage it. Developers only manage their own. */
export function useManagedEmulator(emulatorId: string) {
  const query = api.emulators.byId.useQuery({ id: emulatorId })
  const viewer = api.users.me.useQuery().data
  const isOwn = Boolean(
    query.data?.verifiedDevelopers.some((developer) => developer.userId === viewer?.id),
  )

  return {
    query,
    viewer,
    /** Undefined until both are known. */
    canManage:
      query.data && viewer
        ? hasPermission(viewer.permissions, PERMISSIONS.MANAGE_CUSTOM_FIELDS) &&
          (viewer.role !== Role.DEVELOPER || isOwn)
        : undefined,
  }
}
