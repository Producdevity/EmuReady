import { firstReportType } from '@/features/reports/game-reports/shared/first-report-type'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-facets.schemas'
import { getPageLoadTime } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'

/** How many reports of each kind a game has, and the kind to show first. */
export function useGameFacets(gameId: string, sentFacets?: GameReportFacets) {
  const query = api.gameReports.facets.useQuery(
    { gameId },
    { initialData: sentFacets, initialDataUpdatedAt: getPageLoadTime },
  )

  return { query, facets: query.data, defaultType: firstReportType(query.data) }
}
