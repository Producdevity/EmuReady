import { CLIENT_USAGE_WINDOW_DAYS } from '@/features/api-access/client-usage/shared/client-usage.constants'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ms } from '@/utils/time'
import { ClientUsageRepository } from './client-usage.repository'
import { utcDay } from './utc-day'

const MAX_LISTED_CLIENTS = 100

type UsageTotals = Pick<
  Awaited<ReturnType<ClientUsageRepository['clientTotals']>>[number],
  '_sum' | '_max'
>

function windowStart(): Date {
  return new Date(utcDay(new Date(Date.now() - ms.days(CLIENT_USAGE_WINDOW_DAYS - 1))))
}

function toUsage(totals: UsageTotals) {
  const lastDay = totals._max.day
  return { calls: totals._sum.calls ?? 0, lastCalledOn: lastDay && utcDay(lastDay) }
}

export class ClientUsageService {
  constructor(private readonly repository: ClientUsageRepository) {}

  async clients() {
    const totals = await this.repository.clientTotals(windowStart(), MAX_LISTED_CLIENTS)
    return totals.map((total) => ({ client: total.client, ...toUsage(total) }))
  }

  async endpoints(client: string) {
    const totals = await this.repository.endpointTotals(client, windowStart())
    return totals.map((total) => ({ endpoint: total.endpoint, ...toUsage(total) }))
  }

  async versions(client: string, endpoint: string) {
    const totals = await this.repository.versionTotals(client, endpoint, windowStart())
    return totals.map((total) => ({ version: total.version, ...toUsage(total) }))
  }
}

export function createClientUsageService(prisma: PrismaRepositoryClient): ClientUsageService {
  return new ClientUsageService(new ClientUsageRepository(prisma))
}
