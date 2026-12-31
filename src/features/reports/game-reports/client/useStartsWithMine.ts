import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-facets.schemas'
import { useMyDevices } from '@/hooks/useMyDevices'

/** Whether the reports start with the own devices. Without reports for them all are shown. */
export function useStartsWithMine(facets: GameReportFacets | undefined): boolean | 'pending' {
  const { devices: ownDevices, isPending, isStart, startChipIds } = useMyDevices()
  const startIds = isStart ? ownDevices.map((device) => device.id) : []

  if (isPending || (!facets && startIds.length + startChipIds.length > 0)) return 'pending'

  return (facets?.handheld.devices ?? []).some(
    (device) =>
      startIds.includes(device.id) ||
      (device.socId !== null && startChipIds.includes(device.socId)),
  )
}
