import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { api } from '@/lib/api'

const ALL_DEVICES = 'all'

/** The device in the address, or else the first one saved in the profile. */
export function useHomeDevice() {
  const router = useRouter()
  const requested = useSearchParams().get('deviceId')
  const { isLoaded, isSignedIn } = useUser()

  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn === true,
  })
  const ownDevices =
    preferencesQuery.data?.devicePreferences.map((preference) => preference.device) ?? []

  const requestedId = requested === ALL_DEVICES ? null : requested
  const requestedOwn = ownDevices.find((device) => device.id === requestedId)
  const deviceQuery = api.devices.byId.useQuery(
    { id: requestedId ?? '' },
    { enabled: Boolean(requestedId) && !requestedOwn },
  )

  const ownDevice = requested ? requestedOwn : ownDevices[0]
  const isPending = requested
    ? Boolean(requestedId) && !requestedOwn && deviceQuery.isPending
    : !isLoaded || (isSignedIn === true && preferencesQuery.isPending)

  return {
    device: ownDevice ?? (requestedId ? deviceQuery.data : null) ?? null,
    ownDevices,
    isOwnDevice: Boolean(ownDevice),
    isPending,
    choose: (deviceId: string | null) =>
      router.replace(`/?deviceId=${deviceId ?? ALL_DEVICES}`, { scroll: false }),
  }
}
