import { useRouter, useSearchParams } from 'next/navigation'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'

const ALL_DEVICES = 'all'

export interface HomeDevice {
  id: string
  name: string
  chip: string | null
}

/** The device in the address, or else the first of the viewer's own. */
export function useHomeDevice() {
  const router = useRouter()
  const requested = useSearchParams().get('deviceId')
  const myDevices = useMyDevices()

  const deviceId = requested ?? myDevices.devices.at(0)?.id
  const ownDevice = myDevices.devices.find((device) => device.id === deviceId)
  const deviceQuery = api.devices.byId.useQuery(
    { id: deviceId ?? '' },
    { enabled: deviceId !== undefined && deviceId !== ALL_DEVICES },
  )

  return {
    device: getDevice(),
    myDevices,
    isOwnDevice: ownDevice !== undefined,
    isPending: requested ? deviceQuery.isLoading && !ownDevice : myDevices.isPending,
    choose: (id: string | null) =>
      router.replace(`/?deviceId=${id ?? ALL_DEVICES}`, { scroll: false }),
  }

  function getDevice(): HomeDevice | null {
    if (deviceQuery.data) {
      const { id, soc } = deviceQuery.data
      return { id, name: brandedName(deviceQuery.data), chip: soc?.name ?? null }
    }
    return ownDevice ? { ...ownDevice, chip: null } : null
  }
}
