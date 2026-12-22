import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ms } from '@/utils/time'
import { ClientUsageRepository } from './client-usage.repository'
import { utcDay } from './utc-day'

type UsageTotals = Pick<
  Awaited<ReturnType<ClientUsageRepository['endpointTotals']>>[number],
  '_sum' | '_max'
>

type UsageRow = Pick<
  Awaited<ReturnType<ClientUsageRepository['clientTotals']>>[number],
  'calls' | 'lastDay' | 'total'
>

// A period of N days is today and the N - 1 days before it, in UTC like the recorder.
function periodStart(period: ClientUsagePeriod): string {
  return utcDay(new Date(Date.now() - ms.days(period - 1)))
}

function toUsage(totals: UsageTotals) {
  const lastDay = totals._max.day
  return { calls: totals._sum.calls ?? 0, lastCalledOn: lastDay && utcDay(lastDay) }
}

function toListUsage(row: UsageRow) {
  return { calls: Number(row.calls ?? 0), lastCalledOn: row.lastDay && utcDay(row.lastDay) }
}

function totalOf(rows: UsageRow[]): number {
  return Number(rows[0]?.total ?? 0)
}

export class ClientUsageService {
  constructor(private readonly repository: ClientUsageRepository) {}

  async clients(period: ClientUsagePeriod, limit: number) {
    const rows = await this.repository.clientTotals(periodStart(period), limit)
    return {
      items: rows.map((row) => ({ client: row.client, ...toListUsage(row) })),
      total: totalOf(rows),
    }
  }

  async endpointUsage(period: ClientUsagePeriod, search: string, limit: number) {
    const rows = await this.repository.endpointUsage(periodStart(period), search, limit)
    return {
      items: rows.map((row) => ({ endpoint: row.endpoint, ...toListUsage(row) })),
      total: totalOf(rows),
    }
  }

  async endpointClients(endpoint: string, period: ClientUsagePeriod, limit: number) {
    const rows = await this.repository.endpointClientTotals(endpoint, periodStart(period), limit)
    return {
      items: rows.map((row) => ({ client: row.client, ...toListUsage(row) })),
      total: totalOf(rows),
    }
  }

  async endpoints(client: string, period: ClientUsagePeriod) {
    const totals = await this.repository.endpointTotals(client, periodStart(period))
    return totals.map((total) => ({ endpoint: total.endpoint, ...toUsage(total) }))
  }

  async versions(client: string, endpoint: string, period: ClientUsagePeriod) {
    const totals = await this.repository.versionTotals(client, endpoint, periodStart(period))
    return totals.map((total) => ({ version: total.version, ...toUsage(total) }))
  }
}

export function createClientUsageService(prisma: PrismaRepositoryClient): ClientUsageService {
  return new ClientUsageService(new ClientUsageRepository(prisma))
}
