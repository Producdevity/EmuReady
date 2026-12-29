import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

/** Developers only manage their own emulators. */
export function useManagedEmulator(emulatorId: string) {
  const query = api.emulators.byId.useQuery({ id: emulatorId })
  const viewer = api.users.me.useQuery().data
  const isOwn = Boolean(
    query.data?.verifiedDevelopers.some((developer) => developer.userId === viewer?.id),
  )

  return {
    query,
    viewer,
    canManage:
      query.data && viewer
        ? hasPermission(viewer.permissions, PERMISSIONS.MANAGE_CUSTOM_FIELDS) &&
          (viewer.role !== Role.DEVELOPER || isOwn)
        : undefined,
  }
}
