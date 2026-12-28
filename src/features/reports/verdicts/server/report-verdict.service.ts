import { type z } from 'zod'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { reportVerdictCache, reportVerdictCacheKey } from '@/server/utils/cache/instances'
import { type VerdictTally } from './persistence/report-verdict.prisma'
import { ReportVerdictRepository } from './report-verdict.repository'
import type {
  BestEmulator,
  DriverResults,
  DriverResultsInput,
  GetReportVerdictsSchema,
  ReportVerdict,
  ReportVerdictsSchema,
  VerdictScope,
} from '@/features/reports/verdicts/shared/report-verdict.schemas'

type RatingTally = Pick<VerdictTally, 'performanceId' | 'count'>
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
      const [tallies, rankById] = await Promise.all([
        this.tallies(input, missing, showAdultGames),
        this.performanceRanks(),
      ])
      const emulatorIds = new Set(tallies.map((tally) => tally.emulatorId))
      const emulators =
        emulatorIds.size > 0 ? await this.repository.emulatorNames([...emulatorIds]) : []
      const emulatorNameById = new Map(emulators.map(({ id, name }) => [id, name]))
      const talliesByGame = Map.groupBy(tallies, (tally) => tally.gameId)
      for (const gameId of missing) {
        const verdict = summarize(
          gameId,
          talliesByGame.get(gameId) ?? [],
          rankById,
          emulatorNameById,
        )
        known.set(gameId, verdict)
        reportVerdictCache.set(cacheKey(gameId), verdict)
      }
    }

    return {
      verdicts: gameIds.map((gameId) => known.get(gameId) ?? noVerdict(gameId)),
    }
  }

  async driverResults(
    input: DriverResultsInput,
    showAdultGames: boolean,
    hiddenUserIds: readonly string[],
    driverId: (answer: unknown) => string | null,
  ): Promise<DriverResults> {
    const [reports, rankById] = await Promise.all([
      this.repository.driverReports(input, showAdultGames, hiddenUserIds),
      this.performanceRanks(),
    ])
    const drivers = new Map<string, Map<string, RatingTally>>()
    for (const { authorId, performanceId, customFieldValues } of reports) {
      if (!authorId) continue
      const fileId = driverId(customFieldValues[0]?.value)
      if (!fileId) continue
      let authors = drivers.get(fileId)
      if (!authors) {
        authors = new Map()
        drivers.set(fileId, authors)
      }
      if (!authors.has(authorId)) authors.set(authorId, { performanceId, count: 1 })
    }

    const results: DriverResults = []
    for (const [fileId, authors] of drivers) {
      const ranks = countsByRank(authors.values(), rankById)
      const counts = {
        1: ranks.get(1) ?? 0,
        2: ranks.get(2) ?? 0,
        3: ranks.get(3) ?? 0,
        4: ranks.get(4) ?? 0,
        5: ranks.get(5) ?? 0,
        6: ranks.get(6) ?? 0,
        7: ranks.get(7) ?? 0,
        8: ranks.get(8) ?? 0,
      }
      const people = Object.values(counts).reduce((sum, count) => sum + count, 0)
      if (people > 0) results.push({ fileId, people, counts })
    }
    return results
  }

  private async performanceRanks() {
    const ranks = await this.repository.performanceRanks()
    return new Map(ranks.map(({ id, rank }) => [id, rank]))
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
  return {
    gameId,
    scope: null,
    rank: null,
    reportCount: 0,
    latestReportAt: null,
    bestEmulator: null,
  }
}

function countReports(tallies: readonly VerdictTally[]): number {
  return tallies.reduce((total, tally) => total + tally.count, 0)
}

function rankOf(
  tallies: readonly VerdictTally[],
  rankById: ReadonlyMap<number, number>,
): number | null {
  return verdictRank(countsByRank(tallies, rankById))
}

function countsByRank(tallies: Iterable<RatingTally>, rankById: ReadonlyMap<number, number>) {
  const counts = new Map<number, number>()
  for (const { performanceId, count } of tallies) {
    const rank = rankById.get(performanceId)
    if (rank !== undefined) counts.set(rank, (counts.get(rank) ?? 0) + count)
  }
  return counts
}

function latestOf(tallies: readonly VerdictTally[]): Date | null {
  return tallies.reduce<Date | null>(
    (latest, { latestReportAt }) =>
      latestReportAt && (!latest || latestReportAt > latest) ? latestReportAt : latest,
    null,
  )
}

function bestEmulatorOf(
  tallies: readonly VerdictTally[],
  rankById: ReadonlyMap<number, number>,
  nameById: ReadonlyMap<string, string>,
): BestEmulator | null {
  const emulators: BestEmulator[] = []
  for (const [id, own] of Map.groupBy(tallies, (tally) => tally.emulatorId)) {
    const rank = rankOf(own, rankById)
    const name = nameById.get(id)
    if (rank === null || name === undefined) continue
    emulators.push({ id, name, rank, reportCount: countReports(own) })
  }
  emulators.sort(
    (a, b) =>
      a.rank - b.rank || b.reportCount - a.reportCount || a.name.localeCompare(b.name, 'en'),
  )
  return emulators[0] ?? null
}

function summarize(
  gameId: string,
  tallies: readonly VerdictTally[],
  rankById: ReadonlyMap<number, number>,
  emulatorNameById: ReadonlyMap<string, string>,
): ReportVerdict {
  const scope = SCOPE_PREFERENCE.find((candidate) =>
    tallies.some((tally) => tally.scope === candidate),
  )
  if (!scope) return noVerdict(gameId)

  const counted = tallies.filter((tally) => tally.scope === scope)
  return {
    gameId,
    scope,
    rank: rankOf(counted, rankById),
    reportCount: countReports(counted),
    latestReportAt: latestOf(counted),
    bestEmulator: bestEmulatorOf(counted, rankById, emulatorNameById),
  }
}

export function createReportVerdictService(prisma: PrismaRepositoryClient): ReportVerdictService {
  return new ReportVerdictService(new ReportVerdictRepository(prisma))
}
