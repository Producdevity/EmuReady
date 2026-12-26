import { useGameReportsBrowser } from '@/features/reports/browse/client/reports/useGameReportsBrowser'
import { useGameFacets } from '@/features/reports/game-reports/client/useGameFacets'
import { useMyGameDevices } from '@/features/reports/game-reports/client/useMyGameDevices'
import { type useFirstPage } from '@/hooks/useFirstPage'
import { type FirstGamePage } from '@/types/first-pages'

/** The reports of one game with their filters. */
export function useGameReports(
  gameId: string,
  first?: ReturnType<typeof useFirstPage<FirstGamePage>>,
) {
  const { facets, defaultType } = useGameFacets(gameId, first?.page?.facets)
  const { startsWithMine } = useMyGameDevices(facets)
  const browser = useGameReportsBrowser({ gameId, defaultType, startsWithMine, first })

  return {
    browser,
    isUntested: facets !== undefined && facets.handheld.total + facets.pc.total === 0,
  }
}

export type GameReportsBrowser = ReturnType<typeof useGameReports>['browser']
