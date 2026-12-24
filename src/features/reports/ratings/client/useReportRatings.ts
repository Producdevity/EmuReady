import { api } from '@/lib/api'
import { type RouterInput, type RouterOutput } from '@/types/trpc'

const WORST_GOOD_RANK = 2
const REPORTS_READ_FOR_GAMES = 50

type Filters = Pick<NonNullable<RouterInput['listings']['get']>, 'deviceIds' | 'emulatorIds'>
type Report = RouterOutput['listings']['get']['listings'][number]

export type WellRatedGame = Pick<Report, 'game' | 'performance'>

/** How many Handheld Reports there are, how many say Great or better, and their games. */
export function useReportRatings(filters: Filters, enabled = true) {
  const scalesQuery = api.performanceScales.get.useQuery(undefined, { enabled })
  const performanceIds = scalesQuery.data
    ?.filter((scale) => scale.rank <= WORST_GOOD_RANK)
    .map((scale) => scale.id)

  const reportsQuery = api.listings.get.useQuery({ ...filters, limit: 1 }, { enabled })
  const goodReportsQuery = api.listings.get.useQuery(
    {
      ...filters,
      performanceIds,
      sortField: 'successRate',
      sortDirection: 'desc',
      limit: REPORTS_READ_FOR_GAMES,
    },
    { enabled: enabled && Boolean(performanceIds) },
  )

  return {
    total: reportsQuery.data?.pagination.total,
    good: goodReportsQuery.data?.pagination.total,
    games: getGames(goodReportsQuery.data?.listings ?? []),
    isPending: reportsQuery.isPending || goodReportsQuery.isPending,
    isError: scalesQuery.isError || reportsQuery.isError || goodReportsQuery.isError,
  }
}

function getGames(reports: Report[]): WellRatedGame[] {
  const gameIds = new Set<string>()
  return reports.filter((report) => {
    const isNew = !gameIds.has(report.gameId)
    gameIds.add(report.gameId)
    return isNew
  })
}
