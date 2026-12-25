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
  const details = api.useQueries((router) =>
    isSameDevice ? [] : devices.map((device) => router.devices.byId({ id: device.id })),
  )

  if (isSameDevice) return { match: 'device', other: null } as const

  const chipId = reportDevice.soc?.id
  const sameChipIndex = chipId ? details.findIndex((query) => query.data?.soc?.id === chipId) : -1
  return {
    match: sameChipIndex === -1 ? null : 'chip',
    other: devices.at(Math.max(sameChipIndex, 0)) ?? null,
  } as const
}
