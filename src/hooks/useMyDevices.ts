import { useUser } from '@clerk/nextjs'
import { z } from 'zod'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { brandedName } from '@/utils/hardware-label'

const MyDevicesSchema = z.array(z.object({ id: z.uuid(), name: z.string() }))
export type MyDevice = z.output<typeof MyDevicesSchema>[number]

const NO_DEVICES: MyDevice[] = []

/** The devices someone owns: saved in the account, or in the browser while signed out. */
export function useMyDevices() {
  const { isLoaded, isSignedIn } = useUser()
  const utils = api.useUtils()
  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn === true,
  })
  const [stored, setStored, isHydrated] = useLocalStorage(
    storageKeys.reportFilters.myDevices,
    NO_DEVICES,
    MyDevicesSchema,
  )
  const saveMutation = api.userPreferences.bulkUpdateDevices.useMutation({
    scope: { id: 'hardware-preferences' },
    onSuccess: (devicePreferences) => {
      utils.userPreferences.get.setData(undefined, (current) =>
        current ? { ...current, devicePreferences } : current,
      )
      trackEvent('preference_update', { preference_type: 'device' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const saved = preferencesQuery.data?.devicePreferences.map(({ device }) => ({
    id: device.id,
    name: brandedName(device),
  }))

  return {
    isSignedIn: isSignedIn === true,
    isPending: !isLoaded || !isHydrated || (isSignedIn && preferencesQuery.isPending),
    devices: isSignedIn ? (saved ?? NO_DEVICES) : stored,
    isSaving: saveMutation.isPending,
    save: async (devices: MyDevice[]) => {
      if (isSignedIn) {
        await saveMutation.mutateAsync({ deviceIds: devices.map((device) => device.id) })
      } else {
        setStored(devices)
      }
    },
  }
}

export type MyDevices = ReturnType<typeof useMyDevices>
