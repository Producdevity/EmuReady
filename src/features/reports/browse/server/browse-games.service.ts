import { type z } from 'zod'
import {
  type BrowseGamesInputSchema,
  type BrowseGamesSchema,
  type GameSort,
  type RatingCounts,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { type ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { ApprovalStatus } from '@orm/client'
import { type BrowseGamesRepository } from './browse-games.repository'
import { browseGamesWhere } from './persistence/browse-games.prisma'
import { ratingsPerOption, totalOf } from './rating-counts'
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
      this.ratingsPerGame(input, viewer),
      this.games.keys(
        browseGamesWhere(
          { type: filters.type, systemIds: filters.systemIds, title: filters.search },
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
    const records = await this.games.byIds(pageOfGames.map((game) => game.id))
    const recordById = new Map(records.map((record) => [record.id, record]))

    return {
      games: pageOfGames.flatMap(({ id, rank, reportCount }) => {
        const record = recordById.get(id)
        if (!record) return []
        const { status, ...game } = record
        return [{ ...game, isPending: status === ApprovalStatus.PENDING, rank, reportCount }]
      }),
      pagination: paginationResult(matching.length, pagination),
    }
  }

  private async ratingsPerGame(
    input: z.output<typeof BrowseGamesInputSchema>,
    viewer: ListViewer,
  ): Promise<Map<string, RatingCounts>> {
    const [groups, ranks] = await Promise.all([
      this.scopes
        .scope({ ...input.filters, searchTitles: true }, viewer)
        .then((scope) => this.counts.by('gameId', scope)),
      this.counts.rankByPerformanceId(),
    ])
    return ratingsPerOption(groups, ranks, (gameId) => gameId ?? undefined)
  }
}

function rankGame(game: { id: string; title: string }, ratings?: RatingCounts): RankedGame {
  if (!ratings) return { ...game, rank: null, reportCount: 0 }
  return {
    ...game,
    rank: verdictRank(new Map(ratings.map((count, index) => [index + 1, count]))),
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
