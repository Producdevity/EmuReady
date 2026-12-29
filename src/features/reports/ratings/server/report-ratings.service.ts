import {
  type PcReportRatingFilters,
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import {
  ReportCountsRepository,
  type ReportScope,
} from '@/features/reports/server/report-counts.repository'
import {
  publicHandheldReportsWhere,
  publicPcReportsWhere,
} from '@/features/reports/server/report-list-where'
import { reportRatingsCache } from '@/server/utils/cache/instances'
import { type PrismaClient } from '@orm/client'

export class ReportRatingsService {
  constructor(
    private readonly reports: Pick<
      ReportCountsRepository,
      'ratingScale' | 'byRating' | 'newestByRating'
    >,
  ) {}

  counts(filters: ReportRatingFilters, showNsfw: boolean): Promise<ReportRatings> {
    const { socId, ...columns } = filters
    return this.countScope(
      [filters.gameId, filters.deviceId, socId, filters.emulatorId, showNsfw],
      {
        type: 'handheld',
        where: {
          ...publicHandheldReportsWhere(showNsfw),
          ...columns,
          ...(socId && { device: { socId } }),
        },
      },
    )
  }

  pcCounts(filters: PcReportRatingFilters, showNsfw: boolean): Promise<ReportRatings> {
    return this.countScope(['pc', ...Object.entries(filters).flat(), showNsfw], {
      type: 'pc',
      where: { ...publicPcReportsWhere({ showNsfw, includeWindowsGames: true }), ...filters },
    })
  }

  private async countScope(
    keyParts: readonly (string | boolean | undefined)[],
    scope: ReportScope,
  ): Promise<ReportRatings> {
    const key = keyParts.join(':')
    const cached = reportRatingsCache.get(key)
    if (cached) return cached

    const [scale, groups, newest] = await Promise.all([
      this.reports.ratingScale(),
      this.reports.byRating(scope),
      this.reports.newestByRating(scope),
    ])
    const counts = new Map(groups.map((group) => [group.performanceId, group.count]))
    const ratings = scale.map(({ id, rank, label }) => ({
      rank,
      label,
      count: counts.get(id) ?? 0,
      newestAt: newest.get(id) ?? null,
    }))
    reportRatingsCache.set(key, ratings)
    return ratings
  }
}

export function createReportRatingsService(prisma: PrismaClient) {
  return new ReportRatingsService(new ReportCountsRepository(prisma))
}
