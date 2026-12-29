import { keepPreviousData } from '@tanstack/react-query'
import { CATALOG_GAME_COUNT } from '@/components/catalog/CatalogGames'
import { NEWEST_REPORT_COUNT } from '@/components/catalog/NewestReports'
import { type ResultsFrom } from '@/components/catalog/useResultsFrom'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { getPageLoadTime, type useFirstPage } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'
import { type FirstEmulatorPage } from '@/types/first-pages'

interface Options {
  emulatorId: string
  resultsFrom: ResultsFrom
  first: ReturnType<typeof useFirstPage<FirstEmulatorPage>>
}

/** What the page of an emulator shows about its reports. */
export function useEmulatorPage({ emulatorId, resultsFrom, first }: Options) {
  const deviceId = resultsFrom.ownDevice?.id
  const input = deviceId ? { emulatorId, deviceId } : { emulatorId }
  const enabled = !resultsFrom.isPending
  const sentResults =
    resultsFrom.myDevices.keepsServerRows && first.answers(input) ? first.page?.results : undefined
  const options = { enabled, placeholderData: keepPreviousData }

  const resultsQuery = api.hardwareResults.emulator.useQuery(input, {
    ...options,
    initialData: sentResults,
    initialDataUpdatedAt: getPageLoadTime,
  })
  const labels = useRatingLabels(first.page?.scales)

  const results = resultsQuery.data ?? sentResults ?? first.shownPage?.results
  // The last answer says nothing about a device that was just chosen.
  const isSettled = !resultsQuery.isPlaceholderData
  const device = isSettled ? resultsFrom.device : null
  const chosenId = results?.onDevice ? device?.id : undefined
  const scope = { emulatorId, deviceId: chosenId }
  const details = { ...options, enabled: enabled && results !== undefined }
  const games = { ...scope, limit: CATALOG_GAME_COUNT }
  const wellRatedQuery = api.reportRatings.wellRatedGames.useQuery(games, details)
  const problemsQuery = api.reportRatings.wellRatedGames.useQuery(
    { ...games, outcome: 'problems' },
    details,
  )
  const settingsQuery = api.reportRatings.emulatorSettings.useQuery({ emulatorId })
  const reportsQuery = api.listings.get.useQuery(
    {
      emulatorIds: [emulatorId],
      deviceIds: chosenId ? [chosenId] : undefined,
      limit: NEWEST_REPORT_COUNT,
    },
    details,
  )
  const pcQuery = api.pcListings.get.useQuery(
    { emulatorIds: [emulatorId], limit: NEWEST_REPORT_COUNT },
    { ...details, enabled: details.enabled && !chosenId && Boolean(results?.pcReportCount) },
  )
  const emulatorQuery = api.emulators.byId.useQuery({ id: emulatorId })

  return {
    results,
    error: results ? null : resultsQuery.error,
    retry: resultsQuery.refetch,
    isRetrying: resultsQuery.isRefetching,
    labels,
    isSettled,
    /** Null for the results of all devices. */
    device,
    /** The chosen device, if the emulator has reports on it. */
    chosenId,
    wellRated: wellRatedQuery.data,
    withProblems: problemsQuery.data,
    settings: settingsQuery.data?.settings ?? [],
    reports: reportsQuery.data?.listings ?? [],
    pcReports: chosenId ? [] : (pcQuery.data?.pcListings ?? []),
    verifiedDevelopers: emulatorQuery.data?.verifiedDevelopers ?? [],
    /** Set until every part is there, so none of them pushes the others down. */
    isLoadingParts: [
      resultsQuery,
      wellRatedQuery,
      problemsQuery,
      settingsQuery,
      reportsQuery,
      ...(pcQuery.isLoading ? [pcQuery] : []),
      emulatorQuery,
    ].some((query) => query.isPending),
  }
}
