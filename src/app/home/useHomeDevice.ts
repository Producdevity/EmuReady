import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { api } from '@/lib/api'

const ALL_DEVICES = 'all'

/** The device in the address, or else the first one saved in the profile. */
export function useHomeDevice() {
  const router = useRouter()
  const requested = useSearchParams().get('deviceId')
  const { isLoaded, isSignedIn } = useUser()
  const needsProfile = !requested && isSignedIn === true

  const preferencesQuery = api.userPreferences.get.useQuery(undefined, { enabled: needsProfile })
  const requestedId = requested === ALL_DEVICES ? null : requested
  const deviceQuery = api.devices.byId.useQuery(
    { id: requestedId ?? '' },
    { enabled: Boolean(requestedId) },
  )

  const ownDevice = needsProfile ? preferencesQuery.data?.devicePreferences[0]?.device : undefined
  const isPending = requested
    ? Boolean(requestedId) && deviceQuery.isPending
    : !isLoaded || (needsProfile && preferencesQuery.isPending)

  return {
    device: (requestedId ? deviceQuery.data : ownDevice) ?? null,
    isOwnDevice: Boolean(ownDevice),
    isPending,
    choose: (deviceId: string | null) =>
      router.replace(`/?deviceId=${deviceId ?? ALL_DEVICES}`, { scroll: false }),
  }
}
