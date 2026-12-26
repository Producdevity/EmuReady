import { useGameReportsBrowser } from '@/features/reports/browse/client/reports/useGameReportsBrowser'
import { useGameFacets } from '@/features/reports/game-reports/client/useGameFacets'
import { useMyGameDevices } from '@/features/reports/game-reports/client/useMyGameDevices'

/** The reports of one game with their filters. */
export function useGameReports(gameId: string) {
  const { facets, defaultType } = useGameFacets(gameId)
  const { startsWithMine } = useMyGameDevices(facets)
  const browser = useGameReportsBrowser({ gameId, defaultType, startsWithMine })

  return {
    browser,
    isUntested: facets !== undefined && facets.handheld.total + facets.pc.total === 0,
  }
}

export type GameReportsBrowser = ReturnType<typeof useGameReports>['browser']
