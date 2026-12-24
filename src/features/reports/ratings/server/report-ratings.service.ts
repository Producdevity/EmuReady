import {
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { reportRatingsCache } from '@/server/utils/cache/instances'
import { type PrismaClient } from '@orm/client'
import { ReportRatingsRepository } from './report-ratings.repository'

export class ReportRatingsService {
  constructor(private readonly repository: Pick<ReportRatingsRepository, 'countByRating'>) {}

  async counts(filters: ReportRatingFilters, showNsfw: boolean): Promise<ReportRatings> {
    const key = [filters.deviceId, filters.emulatorId, showNsfw].join(':')
    const cached = reportRatingsCache.get(key)
    if (cached) return cached

    const ratings = await this.repository.countByRating(filters, showNsfw)
    reportRatingsCache.set(key, ratings)
    return ratings
  }
}

export function createReportRatingsService(prisma: PrismaClient) {
  return new ReportRatingsService(new ReportRatingsRepository(prisma))
}
