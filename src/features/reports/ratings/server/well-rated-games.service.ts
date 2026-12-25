import {
  type WellRatedGames,
  type WellRatedGamesInput,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { findVerdict } from '@/features/reports/shared/find-verdict'
import {
  MIN_REPORTS_TO_JUDGE,
  RUNS_WELL_SHARE,
  runsWell,
  WORST_GOOD_RANK,
} from '@/features/reports/shared/good-ratings'
import { type HardwareScope } from '@/features/reports/shared/rated-hardware.schemas'
import { ResourceError } from '@/lib/errors'
import { wellRatedGamesCache } from '@/server/utils/cache/instances'
import { brandedName } from '@/utils/hardware-label'
import { type Prisma, type PrismaClient } from '@orm/client'
import { ratedReportsWhere } from './persistence/report-ratings.prisma'
import { WellRatedGamesRepository } from './well-rated-games.repository'

/** Some candidates also have many bad reports, so more are read than are shown. */
const CANDIDATES_PER_GAME = 4
const MIN_GOOD_REPORTS = Math.ceil(MIN_REPORTS_TO_JUDGE * RUNS_WELL_SHARE)

interface RatedScope {
  scope: HardwareScope
  hardwareName: string | null
  deviceIds?: string[]
  socIds?: string[]
}

export class WellRatedGamesService {
  constructor(
    private readonly repository: Pick<
      WellRatedGamesRepository,
      'device' | 'candidateIds' | 'countByGameAndRating' | 'games'
    >,
    private readonly counts: Pick<ReportCountsRepository, 'ratingScale'>,
  ) {}

  /** Falls back from the device to its chip, then to all devices, until games run well. */
  async list(input: WellRatedGamesInput, showNsfw: boolean): Promise<WellRatedGames> {
    const key = [input.deviceId, input.emulatorId, input.systemId, input.limit, showNsfw].join(':')
    const cached = wellRatedGamesCache.get(key)
    if (cached) return cached

    const result = await this.findNarrowest(input, showNsfw)
    wellRatedGamesCache.set(key, result)
    return result
  }

  private async findNarrowest(
    input: WellRatedGamesInput,
    showNsfw: boolean,
  ): Promise<WellRatedGames> {
    for (const { scope, hardwareName, ...hardware } of await this.scopes(input.deviceId)) {
      const where = ratedReportsWhere(
        {
          ...hardware,
          emulatorIds: input.emulatorId ? [input.emulatorId] : undefined,
          systemIds: input.systemId ? [input.systemId] : undefined,
        },
        showNsfw,
      )
      const games = await this.gamesThatRunWell(where, input.limit)
      if (games.length > 0) return { scope, hardwareName, games }
    }
    return { scope: 'all', hardwareName: null, games: [] }
  }

  private async scopes(deviceId: string | undefined): Promise<RatedScope[]> {
    const everyDevice: RatedScope = { scope: 'all', hardwareName: null }
    if (!deviceId) return [everyDevice]
    const device = await this.repository.device(deviceId)
    if (!device) return ResourceError.device.notFound()
    return [
      { scope: 'device', hardwareName: brandedName(device), deviceIds: [device.id] },
      ...(device.soc
        ? [{ scope: 'chip' as const, hardwareName: device.soc.name, socIds: [device.soc.id] }]
        : []),
      everyDevice,
    ]
  }

  private async gamesThatRunWell(
    where: Prisma.ListingWhereInput,
    limit: number,
  ): Promise<WellRatedGames['games']> {
    const candidateIds = await this.repository.candidateIds({
      where,
      minGoodReports: MIN_GOOD_REPORTS,
      limit: limit * CANDIDATES_PER_GAME,
    })
    if (candidateIds.length === 0) return []

    const [groups, scales] = await Promise.all([
      this.repository.countByGameAndRating(where, candidateIds),
      this.counts.ratingScale(),
    ])
    const goodIds = new Set(
      scales.filter((scale) => scale.rank <= WORST_GOOD_RANK).map((scale) => scale.id),
    )
    const groupsByGame = Map.groupBy(groups, (group) => group.gameId)

    const rated = candidateIds.flatMap((gameId) => {
      const tallies = (groupsByGame.get(gameId) ?? []).map((group) => ({
        performanceId: group.performanceId,
        count: group._count._all,
      }))
      const verdict = findVerdict(tallies, scales)
      const total = countReports(tallies)
      const good = countReports(tallies.filter((tally) => goodIds.has(tally.performanceId)))
      if (!verdict || !runsWell({ good, total })) return []
      return [{ gameId, rating: { rank: verdict.rank, label: verdict.label }, reportCount: total }]
    })

    const shown = rated.toSorted((a, b) => b.reportCount - a.reportCount).slice(0, limit)
    const games = await this.repository.games(shown.map((entry) => entry.gameId))
    const gameById = new Map(games.map((game) => [game.id, game]))
    return shown.flatMap(({ gameId, ...entry }) => {
      const game = gameById.get(gameId)
      return game ? [{ game, ...entry }] : []
    })
  }
}

function countReports(tallies: { count: number }[]): number {
  return tallies.reduce((total, tally) => total + tally.count, 0)
}

export function createWellRatedGamesService(prisma: PrismaClient) {
  return new WellRatedGamesService(
    new WellRatedGamesRepository(prisma),
    new ReportCountsRepository(prisma),
  )
}
