import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBrowseGamesService } from '@/features/reports/games/server/browse-games.service'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { browsedGamesCache, deviceRatingsCache } from '@/server/utils/cache/instances'
import { ApprovalStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('browse-games')
const { db } = fixtures

const visitor = mobileGamesRouter.createCaller({
  prisma: db,
  headers: new Headers(),
  apiKey: null,
  viewerId: null,
  session: null,
})

let systemId: string
let deviceId: string

beforeAll(async () => {
  const authorId = (await fixtures.createUser()).id
  const catalog = await fixtures.createReportCatalog()
  systemId = (await fixtures.createSystem()).id
  deviceId = (await fixtures.createDevice()).id
  const otherDeviceId = (await fixtures.createDevice()).id
  const rated = await fixtures.createGame({ systemId })
  const popular = await fixtures.createGame({ systemId })
  const cpuId = (await fixtures.createCpu()).id
  const waiting = await fixtures.createGame({ systemId })

  await fixtures.createListing(catalog, { gameId: rated.id, deviceId }, { authorId })
  await fixtures.createPcListing(catalog, { gameId: popular.id, cpuId }, { authorId })
  for (let index = 0; index < 2; index++) {
    const target = { gameId: popular.id, deviceId: otherDeviceId }
    await fixtures.createListing(catalog, target, { authorId })
  }
  await fixtures.createListing(
    catalog,
    { gameId: waiting.id, deviceId },
    { authorId, status: ApprovalStatus.PENDING },
  )
  browsedGamesCache.clear()
  deviceRatingsCache.clear()
})

afterAll(fixtures.cleanup)

describe('games.browse', () => {
  it('counts approved reports only, and puts the games rated on the device first', async () => {
    const page = await visitor.browse({ systemIds: [systemId], deviceId })

    expect(page.ratedCount).toBe(1)
    expect(page.games.map(({ reportCount, rank }) => [reportCount, rank !== null])).toEqual([
      [1, true],
      [3, false],
      [0, false],
    ])
    expect(page.games[0]?.system.id).toBe(systemId)
  })

  it('returns the same popular games and totals on both mobile routes', async () => {
    const { games } = await visitor.browse({ sort: 'popular', limit: 20 })
    const popular = await visitor.getPopularGames()
    expect(popular.map(({ id, _count }) => [id, _count.listings + _count.pcListings])).toEqual(
      games.map(({ id, reportCount }) => [id, reportCount]),
    )
  })

  it('counts the games of the system', async () => {
    const { systems } = await visitor.filterCounts({ deviceId })

    expect(systems[systemId]?.total).toBe(3)
    expect(systems[systemId]?.ratings.reduce((sum, count) => sum + count, 0)).toBe(1)
  })
})

describe('games.titles', () => {
  it('lists approved games of the system with their approved reports', async () => {
    await fixtures.createGame({ systemId, status: ApprovalStatus.PENDING })
    await fixtures.createGame({ systemId, isErotic: true })
    browsedGamesCache.clear()

    const { games } = await visitor.titles({ systemIds: [systemId] })

    expect(games.map(({ reportCount }) => reportCount).toSorted((a, b) => a - b)).toEqual([0, 1, 3])
    expect(new Set(games.map((game) => game.systemId))).toEqual(new Set([systemId]))
  })

  it('takes the box art as the cover, and the image of a game without it', async () => {
    const { id } = await fixtures.createSystem()
    const imageUrl = 'https://covers.test/image.png'
    const boxartUrl = 'https://covers.test/boxart.png'
    await fixtures.createGame({ systemId: id, title: 'A', imageUrl, boxartUrl })
    await fixtures.createGame({ systemId: id, title: 'B', imageUrl })
    await fixtures.createGame({ systemId: id, title: 'C' })
    browsedGamesCache.clear()

    const { games } = await visitor.titles({ systemIds: [id] })

    expect(new Map(games.map(({ title, coverUrl }) => [title, coverUrl]))).toEqual(
      new Map([
        ['A', boxartUrl],
        ['B', imageUrl],
        ['C', null],
      ]),
    )
  })
})

it('includes Windows PC Reports in popularity and newest order', async () => {
  const system = await fixtures.createSystem()
  const authorId = (await fixtures.createUser()).id
  const catalog = await fixtures.createReportCatalog()
  const cpuId = (await fixtures.createCpu()).id
  const title = fixtures.nextName('windows-game')
  const first = await fixtures.createGame({ title: `${title} A`, systemId: system.id })
  const second = await fixtures.createGame({ title: `${title} B`, systemId: system.id })
  await fixtures.createListing(
    catalog,
    { gameId: first.id, deviceId },
    { authorId, createdAt: new Date('2020-01-01') },
  )
  await fixtures.createPcListing(
    catalog,
    { gameId: second.id, cpuId },
    { authorId, createdAt: new Date('2020-01-02') },
  )
  await fixtures.createPcListing(
    catalog,
    { gameId: first.id, cpuId },
    { authorId, createdAt: new Date('2020-01-03') },
  )
  await fixtures.rollback(async (tx) => {
    await tx.system.updateMany({ where: { key: 'microsoft_windows' }, data: { key: null } })
    await tx.system.update({ where: { id: system.id }, data: { key: 'microsoft_windows' } })
    browsedGamesCache.clear()
    const browse = createBrowseGamesService(tx)
    const { games } = await browse.page(
      { systemIds: [system.id], sort: 'newest', limit: 50, page: 1 },
      false,
    )
    expect(games.map((g) => [g.id, g.reportCount])).toEqual([
      [first.id, 2],
      [second.id, 1],
    ])
    const cards = await browse.mobilePage({ search: title, limit: 20 }, false)
    expect(cards.games.map((g) => g._count)).toEqual([
      { listings: 1, pcListings: 1 },
      { listings: 0, pcListings: 1 },
    ])
    browsedGamesCache.clear()
  })
})
