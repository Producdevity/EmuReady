import { type ReportRatingFilters } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { WORST_GOOD_RANK } from './good-ratings'

const REPORTS_READ = 50

type Report = RouterOutput['listings']['get']['listings'][number]

/** Games with a Great or Perfect Handheld Report, the most confirmed reports first. */
export function useWellRatedGames(filters: ReportRatingFilters, enabled = true) {
  const scalesQuery = api.performanceScales.get.useQuery(undefined, { enabled })
  const performanceIds = scalesQuery.data
    ?.filter((scale) => scale.rank <= WORST_GOOD_RANK)
    .map((scale) => scale.id)

  const reportsQuery = api.listings.get.useQuery(
    {
      ...(filters.deviceId && { deviceIds: [filters.deviceId] }),
      ...(filters.emulatorId && { emulatorIds: [filters.emulatorId] }),
      performanceIds,
      sortField: 'successRate',
      sortDirection: 'desc',
      limit: REPORTS_READ,
    },
    { enabled: enabled && Boolean(performanceIds) },
  )

  return {
    games: onePerGame(reportsQuery.data?.listings ?? []),
    isPending: reportsQuery.isPending && !scalesQuery.isError,
    isError: scalesQuery.isError || reportsQuery.isError,
  }
}

function onePerGame(reports: Report[]) {
  const gameIds = new Set<string>()
  return reports.filter((report) => {
    const isNew = !gameIds.has(report.gameId)
    gameIds.add(report.gameId)
    return isNew
  })
}
