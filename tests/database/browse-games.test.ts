import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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
  const waiting = await fixtures.createGame({ systemId })

  await fixtures.createListing(catalog, { gameId: rated.id, deviceId }, { authorId })
  for (let index = 0; index < 3; index++) {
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
