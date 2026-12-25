import { keepPreviousData } from '@tanstack/react-query'
import { RATING_COUNT } from '@/data/ratings'
import { api } from '@/lib/api'
import { countReports } from './rating-totals'
import { type ReportFilterControls } from './useReportFilters'

/** The report counts beside the filters. The minimum rating is applied here, without a request. */
export function useFilterSummary(controls: ReportFilterControls) {
  const { applied, filters, isReady } = controls
  const query = api.reportBrowse.summary.useQuery(
    { filters: { ...applied, minRating: RATING_COUNT } },
    { enabled: isReady, placeholderData: keepPreviousData },
  )
  const totalsQuery = api.reportBrowse.optionTotals.useQuery({
    type: applied.type,
    gameId: applied.gameId,
  })
  const summary = query.data

  return {
    ratings: summary?.ratings ?? null,
    total: summary && countReports(summary.ratings),
    matching: summary && countReports(summary.ratings, filters.minRating),
    otherMatching: summary && countReports(summary.otherType, filters.minRating),
    sameChip: summary?.sameChip && {
      chips: summary.sameChip.chips,
      more: countReports(summary.sameChip.more, filters.minRating),
    },
    optionTotals: totalsQuery.data?.options,
    memorySizes: totalsQuery.data?.memorySizes,
    hasTotalsError: totalsQuery.isError && !totalsQuery.data,
    retryTotals: () => void totalsQuery.refetch(),
    isError: query.isError && !summary,
  }
}

export type FilterSummary = ReturnType<typeof useFilterSummary>
