import { keepPreviousData } from '@tanstack/react-query'
import { CATALOG_GAME_COUNT } from '@/components/catalog/CatalogGames'
import { reportCountOf } from '@/components/catalog/good-share'
import { NEWEST_REPORT_COUNT } from '@/components/catalog/NewestReports'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import {
  getPageLoadTime,
  type useFirstPage,
} from '@/features/reports/browse/client/first-page/useFirstPage'
import { type UrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { type FirstDevicePage } from '@/types/first-pages'
import { setUrlParam } from '@/utils/url-params'

/** With fewer reports the page opens with those of all devices with the same chip. */
const MIN_OWN_REPORTS = 5
const SCOPE_PARAM = 'results'

export type DeviceScope = 'device' | 'chip'

interface Options {
  deviceId: string
  urlParams: UrlParams
  first: ReturnType<typeof useFirstPage<FirstDevicePage>>
}

/** What the page of a device shows about its reports. */
export function useDevicePage({ deviceId, urlParams, first }: Options) {
  const input = { device: deviceId }
  const isSent = first.answers(input)
  const resultsQuery = api.hardwareResults.device.useQuery(input, {
    initialData: isSent ? first.page?.results : undefined,
    initialDataUpdatedAt: isSent ? getPageLoadTime : undefined,
  })
  const labels = useRatingLabels(first.page?.scales)
  const results = first.shownPage?.results ?? resultsQuery.data

  const scope = results ? getScope(results, urlParams.params.get(SCOPE_PARAM)) : 'device'
  const hardware = scope === 'chip' && results?.chip ? { socId: results.chip.id } : { deviceId }
  const options = { enabled: results !== undefined, placeholderData: keepPreviousData }
  const games = { ...hardware, limit: CATALOG_GAME_COUNT }
  const wellRatedQuery = api.reportRatings.wellRatedGames.useQuery(games, options)
  const problemsQuery = api.reportRatings.wellRatedGames.useQuery(
    { ...games, outcome: 'problems' },
    options,
  )
  const reportsQuery = api.listings.get.useQuery({
    deviceIds: [deviceId],
    limit: NEWEST_REPORT_COUNT,
  })

  return {
    results,
    error: results ? null : resultsQuery.error,
    retry: resultsQuery.refetch,
    isRetrying: resultsQuery.isRefetching,
    labels,
    scope,
    setScope: (next: DeviceScope) =>
      urlParams.changeParams((params) => setUrlParam(params, SCOPE_PARAM, next)),
    wellRated: wellRatedQuery.data,
    withProblems: problemsQuery.data,
    reports: reportsQuery.data?.listings ?? [],
    /** Set until every part is there, so none of them pushes the others down. */
    isLoadingParts: [resultsQuery, wellRatedQuery, problemsQuery, reportsQuery].some(
      (query) => query.isPending,
    ),
  }
}

function getScope(results: FirstDevicePage['results'], chosen: string | null): DeviceScope {
  if (!results.sameChip) return 'device'
  if (chosen === 'device' || chosen === 'chip') return chosen
  return reportCountOf(results.own.ratings) >= MIN_OWN_REPORTS ? 'device' : 'chip'
}
