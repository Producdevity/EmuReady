import { useUser } from '@clerk/nextjs'
import { useMemo } from 'react'
import { CACHE_DURATIONS } from '@/data/constants'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { api } from '@/lib/api'

/** Devices with reports for this game that match the viewer's saved devices or SoCs. */
export function useMyDevices(devices: GameReportFacets['handheld']['devices']) {
  const user = useUser()
  const isSignedIn = user.isSignedIn === true
  const { data: preferences } = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn,
    staleTime: CACHE_DURATIONS.SHORT,
    gcTime: CACHE_DURATIONS.MEDIUM,
  })

  return useMemo(() => {
    const deviceIds = new Set(preferences?.devicePreferences.map((pref) => pref.deviceId))
    const socIds = new Set(preferences?.socPreferences.map((pref) => pref.socId))
    const reportCounts = new Map(devices.map((device) => [device.id, device.count]))
    const [mainId] = [...deviceIds].toSorted(
      (a, b) => (reportCounts.get(b) ?? 0) - (reportCounts.get(a) ?? 0),
    )
    const mine = devices.filter(
      (device) => deviceIds.has(device.id) || (device.soc !== null && socIds.has(device.soc.id)),
    )
    return {
      isSignedIn,
      isLoaded: user.isLoaded && (!isSignedIn || preferences !== undefined),
      isDefault: Boolean(preferences?.defaultToUserDevices || preferences?.defaultToUserSocs),
      hasPreferences: deviceIds.size > 0 || socIds.size > 0,
      /** The saved device with the most reports for this game, also when it has none. */
      mainId,
      ids: mine.map((device) => device.id),
      reportCount: mine.reduce((sum, device) => sum + device.count, 0),
    }
  }, [devices, preferences, user.isLoaded, isSignedIn])
}
