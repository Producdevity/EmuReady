import { api } from '@/lib/api'
import { gameReportType } from './game-report-type'
import { useGameReportsState } from './useGameReportsState'

/** What a game's reports can be filtered by, and the type of report that the page shows. */
export function useGameFacets(gameId: string) {
  const state = useGameReportsState()
  const query = api.gameReports.facets.useQuery({ gameId })

  return { state, query, facets: query.data, type: gameReportType(state.type, query.data) }
}
