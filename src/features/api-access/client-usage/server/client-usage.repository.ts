import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'
import { addApiClientCalls } from '@orm/sql'
import { type ApiCallCount } from './api-call-buffer'
import { calledSinceWhere, MOST_CALLS_FIRST, USAGE_TOTALS } from './persistence/client-usage.prisma'

export class ClientUsageRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async addCalls(counts: ApiCallCount[]): Promise<void> {
    await this.prisma.$queryRawTyped(
      addApiClientCalls(
        counts.map((count) => count.day),
        counts.map((count) => count.client),
        counts.map((count) => count.version),
        counts.map((count) => count.endpoint),
        counts.map((count) => count.calls),
      ),
    )
  }

  async deleteBefore(day: Date): Promise<void> {
    await this.prisma.apiClientDailyCount.deleteMany({ where: { day: { lt: day } } })
  }

  clientTotals(since: Date, limit: number) {
    return this.prisma.apiClientDailyCount.groupBy({
      by: ['client'],
      where: calledSinceWhere(since),
      ...USAGE_TOTALS,
      orderBy: [MOST_CALLS_FIRST, { client: Prisma.SortOrder.asc }],
      take: limit,
    })
  }

  endpointTotals(client: string, since: Date) {
    return this.prisma.apiClientDailyCount.groupBy({
      by: ['endpoint'],
      where: { client, ...calledSinceWhere(since) },
      ...USAGE_TOTALS,
      orderBy: [MOST_CALLS_FIRST, { endpoint: Prisma.SortOrder.asc }],
    })
  }

  versionTotals(client: string, endpoint: string, since: Date) {
    return this.prisma.apiClientDailyCount.groupBy({
      by: ['version'],
      where: { client, endpoint, ...calledSinceWhere(since) },
      ...USAGE_TOTALS,
      orderBy: [MOST_CALLS_FIRST, { version: Prisma.SortOrder.asc }],
    })
  }
}
