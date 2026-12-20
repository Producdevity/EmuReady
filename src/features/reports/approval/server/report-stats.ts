import { REPORT_STATS_CACHE_KEYS } from '@/features/reports/server/report-caches'
import { type ListingType } from '@/schemas/common'
import { listingStatsCache } from '@/server/utils/cache'
import { type ReportReviewRepository } from './report-review.repository'

export async function cachedReportStats(
  repository: ReportReviewRepository,
  reportType: ListingType,
) {
  const key = REPORT_STATS_CACHE_KEYS[reportType]
  const cached = listingStatsCache.get(key)
  if (cached) return cached
  const stats = await repository.stats(reportType)
  listingStatsCache.set(key, stats)
  return stats
}
