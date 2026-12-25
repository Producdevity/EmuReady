import { useUser } from '@clerk/nextjs'
import { useMemo } from 'react'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'

/** Devices with reports for this game that match the viewer's own devices or saved chips. */
export function useMyGameDevices(devices: GameReportFacets['handheld']['devices']) {
  const isSignedIn = useUser().isSignedIn === true
  const { data: preferences } = api.userPreferences.get.useQuery(undefined, { enabled: isSignedIn })
  const { devices: ownDevices, isPending } = useMyDevices()

  return useMemo(() => {
    const deviceIds = new Set(ownDevices.map((device) => device.id))
    const chipIds = new Set(preferences?.socPreferences.map((preference) => preference.socId))
    const reportCounts = new Map(devices.map((device) => [device.id, device.count]))
    const [mainId] = [...deviceIds].toSorted(
      (a, b) => (reportCounts.get(b) ?? 0) - (reportCounts.get(a) ?? 0),
    )
    const mine = devices.filter(
      (device) => deviceIds.has(device.id) || (device.soc !== null && chipIds.has(device.soc.id)),
    )
    return {
      isPending,
      isDefault: Boolean(preferences?.defaultToUserDevices || preferences?.defaultToUserSocs),
      /** The own device with the most reports for this game, also when it has none. */
      mainId,
      ids: mine.map((device) => device.id),
      reportCount: mine.reduce((sum, device) => sum + device.count, 0),
    }
  }, [devices, ownDevices, preferences, isPending])
}
