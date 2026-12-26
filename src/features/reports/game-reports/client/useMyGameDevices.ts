import { useMemo } from 'react'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-facets.schemas'
import { useMyDevices } from '@/hooks/useMyDevices'

/** What the reports of a game say about the viewer's own devices. */
export function useMyGameDevices(facets: GameReportFacets | undefined) {
  const { devices: ownDevices, isPending, isStart, startChipIds } = useMyDevices()

  return useMemo(() => {
    const devices = facets?.handheld.devices ?? []
    const reportCounts = new Map(devices.map((device) => [device.id, device.count]))
    const [mainId] = ownDevices
      .map((device) => device.id)
      .toSorted((a, b) => (reportCounts.get(b) ?? 0) - (reportCounts.get(a) ?? 0))
    const startIds = isStart ? ownDevices.map((device) => device.id) : []
    const hasReports =
      startIds.some((id) => reportCounts.has(id)) ||
      devices.some((device) => device.socId !== null && startChipIds.includes(device.socId))
    const isStartPending = isPending || (!facets && startIds.length + startChipIds.length > 0)

    return {
      isPending,
      /** The own device with the most reports for this game, also when it has none. */
      mainId,
      /** Without reports for them the page shows those of all devices. */
      startsWithMine: isStartPending ? ('pending' as const) : hasReports,
    }
  }, [facets, isPending, isStart, ownDevices, startChipIds])
}
