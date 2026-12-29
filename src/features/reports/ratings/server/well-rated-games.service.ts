import {
  type WellRatedGames,
  type WellRatedGamesInput,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { findVerdict } from '@/features/reports/shared/find-verdict'
import {
  MIN_REPORTS_TO_JUDGE,
  type RatingShare,
  RUNS_POORLY_SHARE,
  RUNS_WELL_SHARE,
  runsPoorly,
  runsWell,
  WORST_GOOD_RANK,
} from '@/features/reports/shared/good-ratings'
import { type HardwareScope } from '@/features/reports/shared/rated-hardware.schemas'
import { ResourceError } from '@/lib/errors'
import { wellRatedGamesCache } from '@/server/utils/cache/instances'
import { brandedName } from '@/utils/hardware-label'
import { type Prisma, type PrismaClient } from '@orm/client'
import {
  GOOD_RATING_WHERE,
  ratedReportsWhere,
  ratedPcReportsWhere,
} from './persistence/report-ratings.prisma'
import { WellRatedGamesRepository } from './well-rated-games.repository'

/** Some candidates also have many bad reports, so more are read than are shown. */
const CANDIDATES_PER_GAME = 4

const OUTCOMES = {
  well: {
    rating: GOOD_RATING_WHERE,
    minReports: Math.ceil(MIN_REPORTS_TO_JUDGE * RUNS_WELL_SHARE),
    applies: runsWell,
  },
  problems: {
    rating: { NOT: GOOD_RATING_WHERE },
    minReports: Math.ceil(MIN_REPORTS_TO_JUDGE * (1 - RUNS_POORLY_SHARE)),
    applies: runsPoorly,
  },
} satisfies Record<
  WellRatedGamesInput['outcome'],
  {
    rating: Prisma.ListingWhereInput
    minReports: number
    applies: (share: RatingShare) => boolean
  }
>

interface RatedScope {
  scope: HardwareScope
  hardwareName: string | null
  deviceIds?: string[]
  socIds?: string[]
}

class WellRatedGamesService {
  constructor(
    private readonly repository: Pick<
      WellRatedGamesRepository,
      'device' | 'chip' | 'candidateIds' | 'games'
    >,
    private readonly counts: Pick<ReportCountsRepository, 'ratingScale' | 'by' | 'byGames'>,
  ) {}

  /** Games that run well fall back from the device to its chip, then to all devices. */
  async list(input: WellRatedGamesInput, showNsfw: boolean): Promise<WellRatedGames> {
    const key = [
      input.outcome,
      input.deviceId,
      input.socId,
      input.emulatorId,
      input.systemId,
      input.limit,
      showNsfw,
    ].join(':')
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
    for (const { scope, hardwareName, ...hardware } of await this.scopes(input)) {
      const where = ratedReportsWhere(
        {
          ...hardware,
          emulatorIds: input.emulatorId ? [input.emulatorId] : undefined,
          systemIds: input.systemId ? [input.systemId] : undefined,
        },
        showNsfw,
      )
      const pc =
        scope === 'all' && input.emulatorId
          ? ratedPcReportsWhere(
              input.emulatorId,
              showNsfw,
              input.systemId ? [input.systemId] : undefined,
            )
          : undefined
      const games = await this.gamesWithOutcome(where, input, pc)
      if (games.length > 0) return { scope, hardwareName, games }
    }
    return { scope: 'all', hardwareName: null, games: [] }
  }

  private async scopes(input: WellRatedGamesInput): Promise<RatedScope[]> {
    const everyDevice: RatedScope = { scope: 'all', hardwareName: null }
    const hardware = await this.hardwareScopes(input)
    return input.outcome === 'problems' && hardware.length > 0
      ? hardware.slice(0, 1)
      : [...hardware, everyDevice]
  }

  private async hardwareScopes({ deviceId, socId }: WellRatedGamesInput): Promise<RatedScope[]> {
    if (deviceId) {
      const device = await this.repository.device(deviceId)
      if (!device) return ResourceError.device.notFound()
      return [
        { scope: 'device', hardwareName: brandedName(device), deviceIds: [device.id] },
        ...(device.soc ? [chipScope(device.soc)] : []),
      ]
    }
    if (!socId) return []
    const chip = await this.repository.chip(socId)
    return chip ? [chipScope(chip)] : ResourceError.soc.notFound()
  }

  private async gameRatings(
    where: Prisma.ListingWhereInput,
    { outcome, limit }: WellRatedGamesInput,
    pc?: Prisma.PcListingWhereInput,
  ) {
    const handheld = { type: 'handheld', where } as const
    if (pc) {
      // A game can reach the minimum only when both kinds are counted together.
      const groups = await Promise.all([
        this.counts.by('gameId', handheld),
        this.counts.by('gameId', { type: 'pc', where: pc }),
      ])
      return groups.flat()
    }
    const { rating, minReports } = OUTCOMES[outcome]
    const ids = await this.repository.candidateIds({
      where,
      rating,
      minReports,
      limit: limit * CANDIDATES_PER_GAME,
    })
    return ids.length ? this.counts.byGames(ids, handheld) : []
  }

  private async gamesWithOutcome(
    where: Prisma.ListingWhereInput,
    input: WellRatedGamesInput,
    pc?: Prisma.PcListingWhereInput,
  ): Promise<WellRatedGames['games']> {
    const { outcome, limit } = input
    const { applies } = OUTCOMES[outcome]
    const [groups, scales] = await Promise.all([
      this.gameRatings(where, input, pc),
      this.counts.ratingScale(),
    ])
    const goodIds = new Set(
      scales.filter((scale) => scale.rank <= WORST_GOOD_RANK).map((scale) => scale.id),
    )
    const groupsByGame = Map.groupBy(groups, (group) => group.key)
    const rated = [...groupsByGame].flatMap(([gameId, tallies]) => {
      if (!gameId) return []
      const verdict = findVerdict(tallies, scales)
      const total = countReports(tallies)
      const good = countReports(tallies.filter((tally) => goodIds.has(tally.performanceId)))
      if (!verdict || !applies({ good, total })) return []
      return [{ gameId, rating: { rank: verdict.rank, label: verdict.label }, reportCount: total }]
    })

    const shown = rated
      .toSorted((a, b) => b.reportCount - a.reportCount || a.gameId.localeCompare(b.gameId))
      .slice(0, limit)
    const games = await this.repository.games(shown.map((entry) => entry.gameId))
    const gameById = new Map(games.map((game) => [game.id, game]))
    return shown.flatMap(({ gameId, ...entry }) => {
      const game = gameById.get(gameId)
      return game ? [{ game, ...entry }] : []
    })
  }
}

function chipScope(chip: { id: string; name: string }): RatedScope {
  return { scope: 'chip', hardwareName: chip.name, socIds: [chip.id] }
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
