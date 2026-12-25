import { keepPreviousData } from '@tanstack/react-query'
import {
  type PcReportRatingFilters,
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { WORST_GOOD_RANK } from '@/features/reports/shared/good-ratings'
import { api } from '@/lib/api'

/** Approved Handheld Reports per rating, all of them, and how many say Great or better. */
export function useReportRatings(filters: ReportRatingFilters, enabled = true) {
  const { data: counts, isError } = api.reportRatings.counts.useQuery(filters, {
    enabled,
    placeholderData: keepPreviousData,
  })
  return summarize(counts, isError)
}

/** Approved PC Reports with this graphics card or processor per rating. */
export function usePcReportRatings(filters: PcReportRatingFilters) {
  const { data: counts, isError } = api.reportRatings.pcCounts.useQuery(filters)
  return summarize(counts, isError)
}

function summarize(counts: ReportRatings | undefined, isError: boolean) {
  const good = counts?.filter((rating) => rating.rank <= WORST_GOOD_RANK)
  return { counts, total: sumCounts(counts), good: sumCounts(good), isError }
}

function sumCounts(ratings: { count: number }[] | undefined) {
  return ratings?.reduce((sum, rating) => sum + rating.count, 0)
}
