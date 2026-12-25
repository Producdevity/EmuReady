import { keepPreviousData } from '@tanstack/react-query'
import {
  type PcReportRatingFilters,
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { api } from '@/lib/api'

/** Approved Handheld Reports per rating. */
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
  const total = counts?.reduce((sum, rating) => sum + rating.count, 0)
  return { counts, total, isError }
}
