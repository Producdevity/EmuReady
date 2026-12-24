import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ReportRatingsRepository } from '@/features/reports/ratings/server/report-ratings.repository'
import { DevicesRepository } from '@/server/repositories/devices.repository'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { GamesRepository } from '@/server/repositories/games.repository'
import { ApprovalStatus, Prisma } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('public-report-counts')
const { db, prefix } = fixtures
const devices = new DevicesRepository(db)
const emulators = new EmulatorsRepository(db)
const games = new GamesRepository(db)

afterAll(fixtures.cleanup)

async function createScenario() {
  const [author, bannedAuthor] = [await fixtures.createUser(), await fixtures.createUser()]
  await db.userBan.create({
    data: { userId: bannedAuthor.id, bannedById: author.id, reason: 'test' },
  })
  const brand = await fixtures.createBrand()
  const busy = await fixtures.createDevice({ brandId: brand.id })
  const quiet = await fixtures.createDevice({ brandId: brand.id })
  const empty = await fixtures.createDevice({ brandId: brand.id })
  const system = await fixtures.createSystem()
  const game = await fixtures.createGame({ systemId: system.id })
  const hiddenOnly = await fixtures.createGame({ systemId: system.id })
  const adultGame = await fixtures.createGame({ systemId: system.id, isErotic: true })
  const cpu = await fixtures.createCpu()
  const catalog = await fixtures.createReportCatalog()
  const byAuthor = { authorId: author.id }

  await fixtures.createListing(catalog, { gameId: game.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: game.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: adultGame.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: game.id, deviceId: quiet.id }, byAuthor)
  await fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, byAuthor)

  for (const hidden of [
    { ...byAuthor, status: ApprovalStatus.PENDING },
    { ...byAuthor, status: ApprovalStatus.REJECTED },
    { ...byAuthor, deletedAt: new Date() },
    { authorId: bannedAuthor.id },
  ]) {
    await fixtures.createListing(catalog, { gameId: hiddenOnly.id, deviceId: quiet.id }, hidden)
    await fixtures.createPcListing(catalog, { gameId: hiddenOnly.id, cpuId: cpu.id }, hidden)
  }

  return { brand, busy, quiet, empty, system, game, hiddenOnly, adultGame, catalog }
}

let scenario: Awaited<ReturnType<typeof createScenario>>

beforeAll(async () => {
  scenario = await createScenario()
})

describe('devices', () => {
  function listByReports(sortDirection: Prisma.SortOrder, page = 1, limit = 20) {
    const { brand } = scenario
    return devices.list({
      brandId: brand.id,
      sortField: 'listings',
      sortDirection,
      page,
      limit,
      offset: 0,
    })
  }

  it('orders by the public reports and pages through them', async () => {
    const { busy, quiet, empty } = scenario
    const most = await listByReports(Prisma.SortOrder.desc)
    const fewest = await listByReports(Prisma.SortOrder.asc)
    const second = await listByReports(Prisma.SortOrder.desc, 2, 1)

    expect(most.devices.map((device) => [device.id, device._count.listings])).toEqual([
      [busy.id, 2],
      [quiet.id, 1],
      [empty.id, 0],
    ])
    expect(fewest.devices.map((device) => device.id)).toEqual([empty.id, quiet.id, busy.id])
    expect(second.devices.map((device) => device.id)).toEqual([quiet.id])
    expect(second.pagination).toMatchObject({ total: 3, pages: 3, page: 2 })
  })

  it('counts adult games only for viewers who show them', async () => {
    const { busy } = scenario

    expect((await devices.byIdWithCounts(busy.id))?._count.listings).toBe(2)
    expect((await devices.byIdWithCounts(busy.id, true))?._count.listings).toBe(3)
  })

  it('counts approved reports for the app', async () => {
    const { busy } = scenario

    expect((await devices.byIdMobile(busy.id))?._count.listings).toBe(3)
  })
})

describe('emulators', () => {
  it('shows the same count in the list and in the detail', async () => {
    const { emulator } = scenario.catalog
    const { emulators: listed } = await emulators.list({
      search: prefix,
      limit: 20,
      sortField: 'listingCount',
      sortDirection: Prisma.SortOrder.desc,
    })
    const detail = await emulators.byId(emulator.id)

    expect(listed.map((entry) => entry._count.listings)).toEqual([3])
    expect(detail?._count.listings).toBe(3)
  })

  it('puts the emulators with the most public reports first', async () => {
    const counts = (await emulators.getTrending(5)).map((emulator) => emulator.listingCount)

    expect(counts).toEqual(counts.toSorted((a, b) => b - a))
    expect(counts.every((count) => count > 0)).toBe(true)
  })
})

describe('games', () => {
  it('counts public Handheld and PC Reports', async () => {
    const { system, game, hiddenOnly } = scenario
    const { games: listed } = await games.list({ systemId: system.id, limit: 20 })
    const counts = new Map(listed.map((entry) => [entry.id, entry._count]))

    expect(counts.get(game.id)).toEqual({ listings: 3, pcListings: 1 })
    expect(counts.get(hiddenOnly.id)).toEqual({ listings: 0, pcListings: 0 })
  })

  it('files a game without public reports under games without reports', async () => {
    const { system, game, hiddenOnly } = scenario
    const listed = async (listingFilter: 'withListings' | 'noListings') =>
      (await games.list({ systemId: system.id, listingFilter, limit: 20 })).games.map(
        (entry) => entry.id,
      )

    expect(await listed('withListings')).toEqual([game.id])
    expect(await listed('noListings')).toEqual([hiddenOnly.id])
  })
})

describe('report ratings', () => {
  const repository = new ReportRatingsRepository(db)

  it('counts public reports per rating for a device or an emulator', async () => {
    const { busy, catalog } = scenario
    const { label } = catalog.performance
    const count = async (filters: { deviceId?: string; emulatorId?: string }, showNsfw = false) =>
      (await repository.countByRating(filters, showNsfw)).find((entry) => entry.label === label)
        ?.count

    expect(await count({ deviceId: busy.id })).toBe(2)
    expect(await count({ deviceId: busy.id }, true)).toBe(3)
    expect(await count({ emulatorId: catalog.emulator.id })).toBe(3)
  })

  it('keeps ratings without a report, from the best to the worst', async () => {
    const ratings = await repository.countByRating({ deviceId: scenario.empty.id }, false)
    const ranks = ratings.map((rating) => rating.rank)

    expect(ratings.every((rating) => rating.count === 0)).toBe(true)
    expect(ranks).toEqual(ranks.toSorted((a, b) => a - b))
    expect(ranks.length).toBeGreaterThan(0)
  })
})
