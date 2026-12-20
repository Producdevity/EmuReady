import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { reportVerdictCache, reportVerdictCacheKey } from '@/server/utils/cache/instances'
import { type VerdictTally } from './persistence/report-verdict.prisma'
import { ReportVerdictRepository } from './report-verdict.repository'
import { verdictRank } from './verdict-rank'
import type {
  GetReportVerdictsSchema,
  ReportVerdict,
  ReportVerdictsSchema,
  VerdictScope,
} from '../shared/report-verdict.schemas'

type VerdictsInput = z.output<typeof GetReportVerdictsSchema>

const SCOPE_PREFERENCE: readonly VerdictScope[] = ['device', 'soc', 'cpu', 'all']

export class ReportVerdictService {
  constructor(private readonly repository: ReportVerdictRepository) {}

  async verdicts(
    input: VerdictsInput,
    showAdultGames: boolean,
  ): Promise<z.output<typeof ReportVerdictsSchema>> {
    const gameIds = [...new Set(input.gameIds)]
    const audience = `${hardwareKey(input)}:adult:${showAdultGames}`
    const cacheKey = (gameId: string) => reportVerdictCacheKey(input.kind, gameId, audience)

    const known = new Map<string, ReportVerdict>()
    for (const gameId of gameIds) {
      const cached = reportVerdictCache.get(cacheKey(gameId))
      if (cached) known.set(gameId, cached)
    }

    const missing = gameIds.filter((gameId) => !known.has(gameId))
    if (missing.length > 0) {
      const [tallies, ranks] = await Promise.all([
        this.tallies(input, missing, showAdultGames),
        this.repository.performanceRanks(),
      ])
      const rankById = new Map(ranks.map((scale) => [scale.id, scale.rank]))
      const talliesByGame = Map.groupBy(tallies, (tally) => tally.gameId)
      for (const gameId of missing) {
        const verdict = summarize(gameId, talliesByGame.get(gameId) ?? [], rankById)
        known.set(gameId, verdict)
        reportVerdictCache.set(cacheKey(gameId), verdict)
      }
    }

    return {
      verdicts: gameIds.map((gameId) => known.get(gameId) ?? noVerdict(gameId)),
    }
  }

  private async tallies(
    input: VerdictsInput,
    gameIds: string[],
    showAdultGames: boolean,
  ): Promise<VerdictTally[]> {
    if (input.kind === 'pc') return this.repository.pcTallies(gameIds, input.cpuId, showAdultGames)
    const deviceSocId = input.deviceId ? await this.deviceSocId(input.deviceId) : undefined
    const socId = input.socId ?? deviceSocId
    return this.repository.handheldTallies(
      gameIds,
      { deviceId: input.deviceId, socId },
      showAdultGames,
    )
  }

  private async deviceSocId(deviceId: string): Promise<string | null> {
    const device = await this.repository.deviceSoc(deviceId)
    if (!device) return ResourceError.device.notFound()
    return device.socId
  }
}

function hardwareKey(input: VerdictsInput): string {
  return `device:${input.deviceId ?? '-'}:soc:${input.socId ?? '-'}:cpu:${input.cpuId ?? '-'}`
}

function noVerdict(gameId: string): ReportVerdict {
  return { gameId, scope: null, rank: null, reportCount: 0, latestReportAt: null }
}

function summarize(
  gameId: string,
  tallies: readonly VerdictTally[],
  rankById: ReadonlyMap<number, number>,
): ReportVerdict {
  const scope = SCOPE_PREFERENCE.find((candidate) =>
    tallies.some((tally) => tally.scope === candidate),
  )
  if (!scope) return noVerdict(gameId)

  const countsByRank = new Map<number, number>()
  let reportCount = 0
  let latestReportAt: Date | null = null
  for (const tally of tallies) {
    if (tally.scope !== scope) continue
    const rank = rankById.get(tally.performanceId)
    if (rank !== undefined) countsByRank.set(rank, (countsByRank.get(rank) ?? 0) + tally.count)
    reportCount += tally.count
    if (tally.latestReportAt && (!latestReportAt || tally.latestReportAt > latestReportAt)) {
      latestReportAt = tally.latestReportAt
    }
  }

  return { gameId, scope, rank: verdictRank(countsByRank), reportCount, latestReportAt }
}

export function createReportVerdictService(prisma: PrismaRepositoryClient): ReportVerdictService {
  return new ReportVerdictService(new ReportVerdictRepository(prisma))
}
