import { LOOKUP_PAGINATION } from '@/data/constants'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'

interface ReportDevice {
  id: string
  soc: { id: string } | null
}

/** The viewer's own device that says most about a report: the same one, one with its chip, or the first. */
export function useOwnDevice(reportDevice: ReportDevice) {
  const { devices } = useMyDevices()
  const isSameDevice = devices.some((device) => device.id === reportDevice.id)
  const details = api.devices.getByIds.useQuery(
    { ids: devices.map((device) => device.id).slice(0, LOOKUP_PAGINATION.MAX_LIMIT) },
    { enabled: !isSameDevice && devices.length > 0 },
  )

  if (isSameDevice) return { match: 'device', other: null } as const

  const chipId = reportDevice.soc?.id
  const sameChip =
    chipId &&
    devices.find((device) =>
      details.data?.some((found) => found.id === device.id && found.soc?.id === chipId),
    )
  return {
    match: sameChip ? 'chip' : null,
    other: sameChip || (devices[0] ?? null),
  } as const
}
