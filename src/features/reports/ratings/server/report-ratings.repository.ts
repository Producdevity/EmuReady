import {
  type ReportRatingFilters,
  type ReportRatings,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { publicHandheldReportsWhere } from '@/features/reports/server/report-list-where'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'

export class ReportRatingsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async countByRating(filters: ReportRatingFilters, showNsfw: boolean): Promise<ReportRatings> {
    const [scales, groups] = await Promise.all([
      this.prisma.performanceScale.findMany({
        select: { id: true, rank: true, label: true },
        orderBy: { rank: Prisma.SortOrder.asc },
      }),
      this.prisma.listing.groupBy({
        by: ['performanceId'],
        where: { ...publicHandheldReportsWhere(showNsfw), ...filters },
        _count: { _all: true },
      }),
    ])
    const counts = new Map(groups.map((group) => [group.performanceId, group._count._all]))
    return scales.map(({ id, rank, label }) => ({ rank, label, count: counts.get(id) ?? 0 }))
  }
}
