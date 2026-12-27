import { type ListingType } from '@/schemas/common'
import { invalidateReportsSeo, type ReportSeoTarget } from '@/server/cache/invalidation'
import {
  browsedGamesCache,
  deviceRatingsCache,
  invalidateCatalogCompatibilityCacheForDevice,
  invalidateReportVerdictsForGame,
  listingStatsCache,
  steamBatchQueryCache,
} from '@/server/utils/cache/instances'
import { ApprovalStatus } from '@orm'

export type ReportCacheTarget = ReportSeoTarget & { status: ApprovalStatus }

export const REPORT_STATS_CACHE_KEYS = {
  handheld: 'listing-stats',
  pc: 'pc-listing-stats',
} as const satisfies Record<ListingType, string>

export async function refreshReportCaches(reports: readonly ReportCacheTarget[]): Promise<void> {
  for (const reportType of new Set(reports.map((report) => report.reportType))) {
    listingStatsCache.delete(REPORT_STATS_CACHE_KEYS[reportType])
  }
  const deviceIds = reports.flatMap((report) =>
    report.reportType === 'handheld' ? [report.deviceId] : [],
  )
  for (const deviceId of new Set(deviceIds)) {
    invalidateCatalogCompatibilityCacheForDevice(deviceId)
    deviceRatingsCache.delete(deviceId)
  }
  if (deviceIds.length > 0) browsedGamesCache.clear()
  for (const report of reports) invalidateReportVerdictsForGame(report.reportType, report.gameId)

  steamBatchQueryCache.clear()

  const published = reports.filter((report) => report.status === ApprovalStatus.APPROVED)
  if (published.length > 0) await invalidateReportsSeo(published)
}
