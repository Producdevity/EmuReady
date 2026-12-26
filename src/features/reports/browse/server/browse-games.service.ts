import { type z } from 'zod'
import {
  type GameFilterCountsSchema,
  type GetGameFilterCountsSchema,
} from '@/features/reports/browse/shared/filter-counts.schemas'
import { hasHardware, onHardware } from '@/features/reports/browse/shared/filter-edits'
import {
  type BrowseGame,
  type BrowseGamesInputSchema,
  type BrowseGamesSchema,
  type GameSort,
} from '@/features/reports/browse/shared/report-browse.schemas'
import {
  HandheldFiltersSchema,
  type ReportFilters,
} from '@/features/reports/browse/shared/report-filters.schemas'
import {
  addRating,
  noRatings,
  ratingsPerOption,
  totalOf,
} from '@/features/reports/server/rating-counts'
import { type ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import {
  ANONYMOUS_VIEWER,
  type ListViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { ApprovalStatus } from '@orm/client'
import { type BrowseGamesRepository } from './browse-games.repository'
import { browseGamesWhere } from './persistence/browse-games.prisma'
import { type ReportScopesService } from './report-scopes.service'

interface RankedGame {
  id: string
  title: string
  rank: number | null
  reportCount: number
}

export class BrowseGamesService {
  constructor(
    private readonly games: BrowseGamesRepository,
    private readonly scopes: ReportScopesService,
    private readonly counts: ReportCountsRepository,
  ) {}

  async page(
    input: z.output<typeof BrowseGamesInputSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof BrowseGamesSchema>> {
    const { filters, scope, sort } = input
    const [ratings, keys] = await Promise.all([
      this.ratingsPerGame(filters, viewer),
      this.games.keys(
        browseGamesWhere(
          {
            type: filters.type,
            systemIds: filters.systemIds,
            title: filters.search,
            hasReports: scope === 'withReports',
          },
          viewer,
        ),
      ),
    ])

    const matching = keys
      .map((game) => rankGame(game, ratings.get(game.id)))
      .filter((game) => scope === 'all' || game.reportCount > 0 === (scope === 'withReports'))
      .sort(GAME_ORDER[sort])

    const pagination = resolvePagination(input)
    const pageOfGames = matching.slice(pagination.skip, pagination.skip + pagination.take)
    const pageIds = pageOfGames.map((game) => game.id)
    const [records, otherVerdicts] = await Promise.all([
      this.games.byIds(pageIds),
      this.otherVerdicts(input, pageIds, viewer),
    ])
    const recordById = new Map(records.map((record) => [record.id, record]))

    return {
      games: pageOfGames.flatMap(({ id, rank, reportCount }) => {
        const record = recordById.get(id)
        if (!record) return []
        const { status, ...game } = record
        const other = otherVerdicts.get(id)
        return [
          {
            ...game,
            isPending: status === ApprovalStatus.PENDING,
            rank,
            reportCount,
            otherVerdict: other && other.rank !== rank ? other : null,
          },
        ]
      }),
      pagination: paginationResult(matching.length, pagination),
    }
  }

  /** The games of every system, and how many of them have each rating on the device. The ratings are the public ones, as in `games.verdicts`. */
  async filterCounts(
    { deviceId, search }: z.output<typeof GetGameFilterCountsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof GameFilterCountsSchema>> {
    const filters = HandheldFiltersSchema.parse({
      type: 'handheld',
      deviceIds: deviceId ? [deviceId] : [],
      search,
    })
    const everyone = { ...ANONYMOUS_VIEWER, showNsfw: viewer.showNsfw }
    const [ratings, systemIds] = await Promise.all([
      this.ratingsPerGame(filters, everyone),
      this.games.systemIdsByGame(
        browseGamesWhere({ type: 'handheld', systemIds: [], title: search }, everyone),
      ),
    ])
    const systems: z.output<typeof GameFilterCountsSchema>['systems'] = {}
    for (const [gameId, systemId] of systemIds) {
      const system = (systems[systemId] ??= { total: 0, ratings: noRatings() })
      system.total += 1
      const counts = ratings.get(gameId)
      if (counts) addRating(system.ratings, verdictOf(counts) ?? undefined, 1)
    }
    return { systems }
  }

  private async ratingsPerGame(
    filters: ReportFilters,
    viewer: ListViewer,
    gameIds?: string[],
  ): Promise<Map<string, RatingCounts>> {
    const [groups, ranks] = await Promise.all([
      this.scopes
        .scope({ ...filters, searchTitles: true }, viewer)
        .then((scope) =>
          gameIds ? this.counts.byGames(gameIds, scope) : this.counts.by('gameId', scope),
        ),
      this.counts.rankByPerformanceId(),
    ])
    return ratingsPerOption(groups, ranks, (gameId) => gameId ?? undefined)
  }

  private async otherVerdicts(
    input: z.output<typeof BrowseGamesInputSchema>,
    gameIds: string[],
    viewer: ListViewer,
  ): Promise<Map<string, NonNullable<BrowseGame['otherVerdict']>>> {
    const { filters, ownHardwareIds } = input
    const hardware = hasHardware(filters) ? 'all' : 'own'
    if (gameIds.length === 0 || (hardware === 'own' && ownHardwareIds.length === 0)) {
      return new Map()
    }
    const ratings = await this.ratingsPerGame(
      onHardware(filters, hardware === 'own' ? ownHardwareIds : []),
      viewer,
      gameIds,
    )
    return new Map(
      [...ratings].flatMap(([gameId, counts]) => {
        const rank = verdictOf(counts)
        return rank === null ? [] : [[gameId, { hardware, rank }]]
      }),
    )
  }
}

function verdictOf(ratings: RatingCounts): number | null {
  return verdictRank(new Map(ratings.map((count, index) => [index + 1, count])))
}

function rankGame(game: { id: string; title: string }, ratings?: RatingCounts): RankedGame {
  if (!ratings) return { ...game, rank: null, reportCount: 0 }
  return {
    ...game,
    rank: verdictOf(ratings),
    reportCount: totalOf(ratings),
  }
}

const NO_RANK = Number.POSITIVE_INFINITY
const titles = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function byTitle(a: RankedGame, b: RankedGame): number {
  return titles.compare(a.title, b.title) || a.id.localeCompare(b.id)
}

const GAME_ORDER = {
  reports: (a, b) => b.reportCount - a.reportCount || byTitle(a, b),
  rating: (a, b) => {
    const [first, second] = [a.rank ?? NO_RANK, b.rank ?? NO_RANK]
    return first === second ? b.reportCount - a.reportCount || byTitle(a, b) : first - second
  },
  title: byTitle,
} satisfies Record<GameSort, (a: RankedGame, b: RankedGame) => number>
