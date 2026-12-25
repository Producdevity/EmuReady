import { subDays } from 'date-fns'
import {
  DAILY_COUNT_DAYS,
  type ReportDailyCounts,
} from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'

function utcDay(date: Date) {
  return date.toISOString().slice(0, 10)
}

export class ReportDailyCountsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  /** Handheld and PC Reports sent on each of the last days, today included. */
  async lastDays(now: Date): Promise<ReportDailyCounts> {
    const days = Array.from({ length: DAILY_COUNT_DAYS }, (_, index) =>
      utcDay(subDays(now, DAILY_COUNT_DAYS - 1 - index)),
    )
    const query = {
      where: { createdAt: { gte: new Date(`${days[0]}T00:00:00Z`) }, ...NOT_DELETED },
      select: { createdAt: true },
    } as const
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.findMany(query),
      this.prisma.pcListing.findMany(query),
    ])

    const counts = new Map(days.map((day) => [day, 0]))
    for (const { createdAt } of [...handheld, ...pc]) {
      const day = utcDay(createdAt)
      counts.set(day, (counts.get(day) ?? 0) + 1)
    }
    return days.map((date) => ({ date, count: counts.get(date) ?? 0 }))
  }
}
