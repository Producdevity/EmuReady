import {
  type BrowseGamesInput,
  type BrowsedGames,
  type GameFilterCounts,
  type GameFilterCountsInput,
  type GameSort,
  type GameTitles,
  type GameTitlesInput,
} from '@/features/reports/games/shared/browse-games.schemas'
import { noRatings, addRating } from '@/features/reports/server/rating-counts'
import { type PageRequest } from '@/schemas/pagination'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { browsedGamesCache, deviceRatingsCache } from '@/server/utils/cache/instances'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { inIdOrder } from '@/server/utils/report-ranking'
import { normalizeString } from '@/utils/text'
import {
  type BrowsedGame,
  BrowseGamesRepository,
  type DeviceRatings,
} from './browse-games.repository'

interface RatedGame extends BrowsedGame {
  rank: number | null
  latestOnDeviceAt: Date | null
}

type Order = (a: RatedGame, b: RatedGame) => number

export class BrowseGamesService {
  constructor(
    private readonly repository: Pick<
      BrowseGamesRepository,
      'games' | 'deviceRatings' | 'cards' | 'mobileCards'
    >,
  ) {}

  async page(input: BrowseGamesInput, showAdultGames: boolean): Promise<BrowsedGames> {
    const { shown, ratedCount, pagination } = await this.selectPage(input, showAdultGames)
    const cards = await this.repository.cards(shown.map(({ id }) => id))
    const cardOf = new Map(cards.map((card) => [card.id, card]))
    return {
      games: shown.flatMap(({ id, reportCount, rank }) => {
        const card = cardOf.get(id)
        return card ? [{ ...card, reportCount, rank }] : []
      }),
      ratedCount,
      pagination,
    }
  }

  async mobilePage(
    input: PageRequest & { systemId?: string; search?: string },
    showAdultGames: boolean,
  ) {
    const { shown, pagination } = await this.selectPage(
      {
        ...input,
        systemIds: input.systemId ? [input.systemId] : undefined,
        sort: 'popular',
      },
      showAdultGames,
    )
    const ids = shown.map((game) => game.id)
    const cards = await this.repository.mobileCards(ids, showAdultGames)
    return { games: inIdOrder(ids, cards), pagination }
  }

  private async selectPage(
    input: Omit<BrowseGamesInput, 'page'> & PageRequest,
    showAdultGames: boolean,
  ) {
    const { worstRank } = input
    const systemIds = input.systemIds?.length ? new Set(input.systemIds) : null
    const words = wordsOf(input.search)
    const games = (
      await this.ratedGames(
        showAdultGames,
        input.deviceId ? this.ratings(input.deviceId) : NO_DEVICE,
      )
    ).filter(
      (game) =>
        (systemIds === null || systemIds.has(game.systemId)) &&
        (worstRank === undefined || (game.rank !== null && game.rank <= worstRank)) &&
        hasWords(game, words),
    )
    const isGrouped = words.length === 0 && input.sort !== 'title' && input.deviceId !== undefined
    games.sort(
      words.length > 0
        ? bestMatchFirst(words)
        : isGrouped
          ? ratedFirst(input.sort)
          : ORDER[input.sort],
    )

    const pagination = resolvePagination(input)
    const shown = games.slice(pagination.skip, pagination.skip + pagination.take)
    return {
      shown,
      ratedCount: isGrouped ? games.filter(({ rank }) => rank !== null).length : null,
      pagination: paginationResult(games.length, pagination),
    }
  }

  async filterCounts(
    input: GameFilterCountsInput,
    showAdultGames: boolean,
  ): Promise<GameFilterCounts> {
    const words = wordsOf(input.search)
    const systems: GameFilterCounts['systems'] = {}
    for (const game of await this.ratedGames(
      showAdultGames,
      input.deviceId ? this.ratings(input.deviceId) : this.repository.deviceRatings(),
    )) {
      if (!hasWords(game, words)) continue
      const system = (systems[game.systemId] ??= {
        total: 0,
        ratings: noRatings(),
      })
      system.total += 1
      addRating(system.ratings, game.rank ?? undefined, 1)
    }
    return { systems }
  }

  async titles(input: GameTitlesInput, showAdultGames: boolean): Promise<GameTitles> {
    const systemIds = new Set(input.systemIds)
    const games = await this.visibleGames(showAdultGames)
    return {
      games: games
        .filter(({ systemId }) => systemIds.has(systemId))
        .map(({ id, systemId, title, coverUrl, reportCount }) => ({
          id,
          systemId,
          title,
          coverUrl,
          reportCount,
        })),
    }
  }

  private async visibleGames(showAdultGames: boolean): Promise<BrowsedGame[]> {
    return (await this.games()).filter(({ isErotic }) => showAdultGames || !isErotic)
  }

  private async ratedGames(
    showAdultGames: boolean,
    reportRatings: DeviceRatings | Promise<DeviceRatings>,
  ): Promise<RatedGame[]> {
    const [games, ratings] = await Promise.all([this.visibleGames(showAdultGames), reportRatings])
    return games.map((game) => {
      const rating = ratings.get(game.id)
      return {
        ...game,
        rank: rating?.rank ?? null,
        latestOnDeviceAt: rating?.latestReportAt ?? null,
      }
    })
  }

  private games(): Promise<readonly BrowsedGame[]> {
    const known = browsedGamesCache.get('games')
    if (known) return known
    const games = this.repository.games()
    browsedGamesCache.set('games', games)
    games.catch(() => browsedGamesCache.delete('games'))
    return games
  }

  private ratings(deviceId: string): Promise<DeviceRatings> {
    const known = deviceRatingsCache.get(deviceId)
    if (known) return known
    const ratings = this.repository.deviceRatings(deviceId)
    deviceRatingsCache.set(deviceId, ratings)
    ratings.catch(() => deviceRatingsCache.delete(deviceId))
    return ratings
  }
}

const NO_DEVICE: DeviceRatings = new Map()

function wordsOf(search: string | undefined): string[] {
  return normalizeString(search ?? '')
    .split(/\s+/)
    .filter(Boolean)
}

function searchedTitle({ normalizedTitle, title }: BrowsedGame): string {
  return normalizedTitle ?? normalizeString(title)
}

function hasWords(game: BrowsedGame, words: readonly string[]): boolean {
  const title = searchedTitle(game)
  return words.every((word) => title.includes(word))
}

const titles = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

const byTitle: Order = (a, b) => titles.compare(a.title, b.title) || a.id.localeCompare(b.id, 'en')

function newestFirst(a: Date | null, b: Date | null): number {
  return (b?.getTime() ?? 0) - (a?.getTime() ?? 0)
}

const byNewest: Order = (a, b) => newestFirst(a.latestReportAt, b.latestReportAt) || byTitle(a, b)

const byReports: Order = (a, b) => b.reportCount - a.reportCount || byNewest(a, b)

const ORDER = {
  popular: byReports,
  newest: byNewest,
  title: byTitle,
} satisfies Record<GameSort, Order>

function ratedFirst(sort: GameSort): Order {
  return (a, b) => {
    if ((a.rank === null) !== (b.rank === null)) return a.rank === null ? 1 : -1
    const onDevice =
      sort === 'newest' && a.rank !== null ? newestFirst(a.latestOnDeviceAt, b.latestOnDeviceAt) : 0
    return onDevice || ORDER[sort](a, b)
  }
}

/** The whole title, its start, the start of a word, then anywhere. */
function likeness(game: BrowsedGame, search: string): number {
  const title = searchedTitle(game)
  if (title === search) return 3
  if (title.startsWith(search)) return 2
  return ` ${title}`.includes(` ${search}`) ? 1 : 0
}

function bestMatchFirst(words: readonly string[]): Order {
  const search = words.join(' ')
  return (a, b) => likeness(b, search) - likeness(a, search) || byReports(a, b)
}

export function createBrowseGamesService(prisma: PrismaRepositoryClient): BrowseGamesService {
  return new BrowseGamesService(new BrowseGamesRepository(prisma))
}
