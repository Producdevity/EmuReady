import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BrowseGamesSchema,
  GetGameTitlesSchema,
} from '@/features/reports/games/shared/browse-games.schemas'
import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { browsedGamesCache, deviceRatingsCache } from '@/server/utils/cache/instances'
import { searchTitleOf } from '@/test/search-title'
import { ApprovalStatus } from '@orm'
import { type BrowsedGame, type GameCard } from './browse-games.repository'
import { BrowseGamesService } from './browse-games.service'

const PS2 = '00000000-0000-4000-a000-000000000001'
const SWITCH = '00000000-0000-4000-a000-000000000002'
const PSP = '00000000-0000-4000-a000-000000000003'
const DEVICE = '00000000-0000-4000-a000-000000000004'

const day = (value: number) => new Date(Date.UTC(2026, 0, value))

function game(
  title: string,
  systemId: string,
  reportCount: number,
  latest: number | null,
  isErotic = false,
): BrowsedGame {
  return {
    id: title,
    title,
    searchTitle: searchTitleOf(title),
    coverUrl: null,
    systemId,
    isErotic,
    reportCount,
    latestReportAt: latest === null ? null : day(latest),
  }
}

const GAMES = [
  game('Okami', PS2, 5, 20),
  game('Mario Kart 8', SWITCH, 90, 3),
  { ...game('Super Mario Odyssey', SWITCH, 120, 9), coverUrl: 'https://covers.test/odyssey.png' },
  game('Mario', PSP, 0, null),
  game('God of War', PS2, 40, 12),
  game('Grown-ups only', PS2, 200, 25, true),
]

const repository = {
  games: vi.fn(async () => GAMES),
  deviceRatings: vi.fn(
    async () =>
      new Map([
        ['Okami', { rank: 1, latestReportAt: day(2) }],
        ['God of War', { rank: 4, latestReportAt: day(12) }],
      ]),
  ),
  mobileCards: vi.fn(async (ids: string[]) =>
    ids
      .map((id) => ({
        id,
        title: id,
        system: { id: PS2, name: 'PlayStation 2', key: null },
        systemId: PS2,
        normalizedTitle: null,
        imageUrl: null,
        boxartUrl: null,
        bannerUrl: null,
        tgdbGameId: null,
        metadata: null,
        isErotic: false,
        ageRating: null,
        status: ApprovalStatus.APPROVED,
        createdAt: day(1),
        _count: { listings: 0, pcListings: 0 },
      }))
      .reverse(),
  ),
  cards: vi.fn(async (ids: string[]) =>
    ids
      .map((id): GameCard => ({
        id,
        title: id,
        imageUrl: null,
        boxartUrl: null,
        system: { id: PS2, name: 'PlayStation 2', key: 'sony_playstation_2' },
      }))
      .reverse(),
  ),
}

const service = new BrowseGamesService(repository)

async function browse(input: Parameters<typeof BrowseGamesSchema.parse>[0], adult = false) {
  const page = await service.page(BrowseGamesSchema.parse(input), adult)
  return { ...page, titles: page.games.map(({ title }) => title) }
}

beforeEach(() => {
  vi.clearAllMocks()
  browsedGamesCache.clear()
  deviceRatingsCache.clear()
})

describe('BrowseGamesService.page', () => {
  it('puts the games with the most reports first, without adult games', async () => {
    const page = await browse({})

    expect(page.titles).toEqual([
      'Super Mario Odyssey',
      'Mario Kart 8',
      'God of War',
      'Okami',
      'Mario',
    ])
    expect(page.ratedCount).toBeNull()
    expect((await browse({}, true)).titles[0]).toBe('Grown-ups only')
  })

  it('puts the games rated on the device first', async () => {
    const page = await browse({ deviceId: DEVICE })

    expect(page.titles.slice(0, 3)).toEqual(['God of War', 'Okami', 'Super Mario Odyssey'])
    expect(page.ratedCount).toBe(2)
    expect(page.games.slice(0, 3).map(({ rank }) => rank)).toEqual([4, 1, null])
  })

  it('goes by the newest report on the device, then on any device', async () => {
    const page = await browse({ deviceId: DEVICE, sort: 'newest' })

    expect(page.titles).toEqual([
      'God of War',
      'Okami',
      'Super Mario Odyssey',
      'Mario Kart 8',
      'Mario',
    ])
  })

  it('goes from A to Z without groups', async () => {
    const page = await browse({ deviceId: DEVICE, sort: 'title' })

    expect(page.titles[0]).toBe('God of War')
    expect(page.titles.at(-1)).toBe('Super Mario Odyssey')
    expect(page.ratedCount).toBeNull()
  })

  it('takes several systems and a worst rating', async () => {
    expect((await browse({ systemIds: [SWITCH, PSP] })).pagination.total).toBe(3)
    expect((await browse({ deviceId: DEVICE, worstRank: 2 })).titles).toEqual(['Okami'])
    expect(BrowseGamesSchema.safeParse({ worstRank: 2 }).success).toBe(false)
  })

  it('puts the best match first in a search', async () => {
    expect((await browse({ search: ' MARIO ', deviceId: DEVICE })).titles).toEqual([
      'Mario',
      'Mario Kart 8',
      'Super Mario Odyssey',
    ])
    expect((await browse({ search: 'mario odyssey' })).titles).toEqual(['Super Mario Odyssey'])
  })

  it.each([
    ['spiderman', 'Spider-Man', 'Spiderman Deluxe'],
    ['fantasy 2', 'Fantasy II', 'Fantasy 20'],
    ['fantasy 10 2', 'Fantasy X-2', 'Fantasy 10 2 Deluxe'],
  ])('puts the whole title first for %s in any spelling', async (search, whole, longer) => {
    repository.games.mockResolvedValueOnce([game(longer, PS2, 50, 1), game(whole, PS2, 1, 1)])

    expect((await browse({ search })).titles).toEqual([whole, longer])
  })

  it('finds no title of only signs for a zero', async () => {
    repository.games.mockResolvedValueOnce([game('***', PS2, 1, 1), game('Zero 0', PS2, 1, 1)])

    expect((await browse({ search: '0!' })).titles).toEqual(['Zero 0'])
  })

  it.each([
    ['mega man x', ['Mega Man X', 'Mega Man 10']],
    ['mega man 10', ['Mega Man 10', 'Mega Man X']],
    [
      'fighter 2',
      ['Fighter 2', 'Fighter II', 'Fighter 2 Turbo', 'Fighter II Turbo', 'Fighter 2010'],
    ],
    ['street fighter 2', ['Street Fighter 2', 'Super Street Fighter 2', 'StreetFighter2010']],
  ])('puts the typed numeral first for %s', async (search, titles) => {
    repository.games.mockResolvedValueOnce(
      titles.map((title, reportCount) => game(title, PS2, reportCount, 1)),
    )

    expect((await browse({ search })).titles).toEqual(titles)
  })

  it('does not match across the words of a title', async () => {
    repository.games.mockResolvedValueOnce([
      game('Dragon Ball', PS2, 50, 1),
      game('NBA Jam', PS2, 1, 1),
    ])

    const { titles, pagination } = await browse({ search: 'nba' })

    expect(titles).toEqual(['NBA Jam'])
    expect(pagination.total).toBe(1)
  })

  it('finds nothing for signs alone and filters nothing for a blank search', async () => {
    const signs = await browse({ search: '!!!' })

    expect([signs.titles, signs.pagination.total]).toEqual([[], 0])
    expect((await browse({ search: '  ' })).titles).toHaveLength(5)
    expect((await service.filterCounts({ search: '!!!' }, false)).systems).toEqual({})
  })

  it('goes through all games page by page', async () => {
    const pages = await Promise.all([1, 2, 3].map((page) => browse({ page, limit: 2 })))

    expect(pages.flatMap(({ titles }) => titles)).toHaveLength(5)
    expect(new Set(pages.flatMap(({ titles }) => titles)).size).toBe(5)
    expect(repository.games).toHaveBeenCalledOnce()
  })

  it('reads the games again after a failure', async () => {
    repository.games.mockRejectedValueOnce(new Error('no connection'))

    await expect(browse({})).rejects.toThrow('no connection')
    expect((await browse({})).titles).toHaveLength(5)
  })
})

describe('BrowseGamesService.filterCounts', () => {
  it('counts the games of each system by their rating on the device', async () => {
    const { systems } = await service.filterCounts({ deviceId: DEVICE }, false)

    expect(systems[PS2]).toEqual({ total: 2, ratings: [1, 0, 0, 1, 0, 0, 0, 0] })
    expect(systems[SWITCH]?.total).toBe(2)
    expect((await service.filterCounts({ search: 'odyssey' }, false)).systems).toEqual({
      [SWITCH]: { total: 1, ratings: [0, 0, 0, 0, 0, 0, 0, 0] },
    })
  })
})

describe('BrowseGamesService.titles', () => {
  it('lists the games of the requested systems with their covers and reports, and nothing more', async () => {
    const { games } = await service.titles({ systemIds: [SWITCH, PSP] }, false)

    expect(games).toEqual([
      {
        id: 'Mario Kart 8',
        systemId: SWITCH,
        title: 'Mario Kart 8',
        coverUrl: null,
        reportCount: 90,
      },
      {
        id: 'Super Mario Odyssey',
        systemId: SWITCH,
        title: 'Super Mario Odyssey',
        coverUrl: 'https://covers.test/odyssey.png',
        reportCount: 120,
      },
      { id: 'Mario', systemId: PSP, title: 'Mario', coverUrl: null, reportCount: 0 },
    ])
  })

  it('lists adult games only for accounts that show them', async () => {
    const titlesFor = async (showAdultGames: boolean) =>
      (await service.titles({ systemIds: [PS2] }, showAdultGames)).games.map(({ title }) => title)

    expect(await titlesFor(false)).toEqual(['Okami', 'God of War'])
    expect(await titlesFor(true)).toEqual(['Okami', 'God of War', 'Grown-ups only'])
  })

  it('needs one to a hundred systems', () => {
    const accepts = (count: number) =>
      GetGameTitlesSchema.safeParse({ systemIds: Array.from({ length: count }, () => PS2) }).success

    expect([0, 1, 100, 101].map(accepts)).toEqual([false, true, true, false])
  })
})

describe('mobile game cards', () => {
  it.each([{ page: 2, offset: 2 }, { offset: 1 }])(
    'keeps the requested slice in browse order for %o',
    async (input) => {
      const result = await service.mobilePage({ ...input, limit: 2 }, false)
      const all = await browse({})
      expect(result.games.map((game) => game.title)).toEqual(
        all.titles.slice(input.offset, input.offset + 2),
      )
      expect(result.pagination.offset).toBe(input.offset)
    },
  )

  it('ranks a whole title ahead of more reported matches', async () => {
    const result = await service.mobilePage({ search: 'mario', limit: 2 }, false)
    expect(result.games.map((game) => game.title)).toEqual(['Mario', 'Mario Kart 8'])
  })
})

it.each(['handheld', 'pc'] as const)(
  'refreshes game totals after a %s report changes',
  async (reportType) => {
    const before = await browse({})
    const report = {
      id: 'report',
      gameId: 'Okami',
      emulatorId: 'emulator',
      status: ApprovalStatus.PENDING,
    }
    repository.games.mockResolvedValueOnce([game('Okami', PS2, 6, 21)])
    await refreshReportCaches([
      reportType === 'handheld'
        ? { ...report, reportType, deviceId: DEVICE }
        : { ...report, reportType, cpuId: 'cpu', gpuId: null },
    ])
    expect(before.games.find((g) => g.id === 'Okami')?.reportCount).toBe(5)
    expect((await browse({})).games[0].reportCount).toBe(6)
  },
)
