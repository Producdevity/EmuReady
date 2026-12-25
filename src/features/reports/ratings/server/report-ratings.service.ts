import {
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { publicHandheldReportsWhere } from '@/features/reports/server/report-list-where'
import { reportRatingsCache } from '@/server/utils/cache/instances'
import { type PrismaClient } from '@orm/client'

export class ReportRatingsService {
  constructor(private readonly reports: Pick<ReportCountsRepository, 'ratingScale' | 'byRating'>) {}

  async counts(filters: ReportRatingFilters, showNsfw: boolean): Promise<ReportRatings> {
    const key = [filters.gameId, filters.deviceId, filters.emulatorId, showNsfw].join(':')
    const cached = reportRatingsCache.get(key)
    if (cached) return cached

    const [scale, groups] = await Promise.all([
      this.reports.ratingScale(),
      this.reports.byRating({
        type: 'handheld',
        where: { ...publicHandheldReportsWhere(showNsfw), ...filters },
      }),
    ])
    const counts = new Map(groups.map((group) => [group.performanceId, group.count]))
    const ratings = scale.map(({ id, rank, label }) => ({
      rank,
      label,
      count: counts.get(id) ?? 0,
    }))
    reportRatingsCache.set(key, ratings)
    return ratings
  }
}

export function createReportRatingsService(prisma: PrismaClient) {
  return new ReportRatingsService(new ReportCountsRepository(prisma))
}
