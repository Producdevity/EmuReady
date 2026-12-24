import { type ReportRatingFilters } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { api } from '@/lib/api'
import { WORST_GOOD_RANK } from './good-ratings'

/** Approved Handheld Reports per rating, all of them, and how many say Great or better. */
export function useReportRatings(filters: ReportRatingFilters, enabled = true) {
  const { data: counts, isError } = api.reportRatings.counts.useQuery(filters, { enabled })
  const good = counts?.filter((rating) => rating.rank <= WORST_GOOD_RANK)

  return { counts, total: sumCounts(counts), good: sumCounts(good), isError }
}

function sumCounts(ratings: { count: number }[] | undefined) {
  return ratings?.reduce((sum, rating) => sum + rating.count, 0)
}
