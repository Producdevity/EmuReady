import { keepPreviousData } from '@tanstack/react-query'
import {
  type PcReportRatingFilters,
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { summarizeRatings } from '@/features/reports/ratings/shared/summarize-ratings'
import { api } from '@/lib/api'

/** Approved Handheld Reports per rating, with what most of them say. */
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
  const summary = counts && summarizeRatings(counts)
  return { counts, summary, total: summary?.total, isError }
}
