import { useRouter, useSearchParams } from 'next/navigation'
import { ALL_DEVICES } from '@/features/reports/browse/client/my-devices/DeviceMenu'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'

export interface HomeDevice {
  id: string
  name: string
  chip: string | null
}

export function useHomeDevice() {
  const router = useRouter()
  const requested = useSearchParams().get('deviceId')
  const myDevices = useMyDevices()

  const deviceId = requested ?? myDevices.chosenDevice?.id
  const ownDevice = myDevices.devices.find((device) => device.id === deviceId)
  const deviceQuery = api.devices.byId.useQuery(
    { id: deviceId ?? '' },
    { enabled: deviceId !== undefined && deviceId !== ALL_DEVICES.value },
  )

  return {
    device: getDevice(),
    myDevices,
    isOwnDevice: ownDevice !== undefined,
    isPending: requested ? deviceQuery.isLoading && !ownDevice : myDevices.isPending,
    /** An address with a device hides the chosen one. */
    showChosen: () => {
      if (requested) router.replace('/', { scroll: false })
    },
  }

  function getDevice(): HomeDevice | null {
    if (deviceQuery.data) {
      const { id, soc } = deviceQuery.data
      return { id, name: brandedName(deviceQuery.data), chip: soc?.name ?? null }
    }
    return ownDevice ? { ...ownDevice, chip: null } : null
  }
}
