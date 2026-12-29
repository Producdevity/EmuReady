import { addDays } from 'date-fns'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBrowseGamesService } from '@/features/reports/games/server/browse-games.service'
import { createReportRatingsService } from '@/features/reports/ratings/server/report-ratings.service'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { reportLists } from '@/server/api/reports-composition'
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
  const pendingGame = await fixtures.createGame({
    systemId: system.id,
    status: ApprovalStatus.PENDING,
  })
  const cpu = await fixtures.createCpu()
  const catalog = await fixtures.createReportCatalog()
  const hiddenCatalog = await fixtures.createReportCatalog()
  const byAuthor = { authorId: author.id }

  await fixtures.createListing(catalog, { gameId: game.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: game.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: adultGame.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: pendingGame.id, deviceId: busy.id }, byAuthor)
  await fixtures.createListing(catalog, { gameId: game.id, deviceId: quiet.id }, byAuthor)
  await fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, byAuthor)
  await fixtures.createPcListing(catalog, { gameId: adultGame.id, cpuId: cpu.id }, byAuthor)
  await fixtures.createPcListing(catalog, { gameId: pendingGame.id, cpuId: cpu.id }, byAuthor)

  for (const hidden of [
    { ...byAuthor, status: ApprovalStatus.PENDING },
    { ...byAuthor, status: ApprovalStatus.REJECTED },
    { ...byAuthor, deletedAt: new Date() },
    { authorId: bannedAuthor.id },
  ]) {
    await fixtures.createListing(catalog, { gameId: hiddenOnly.id, deviceId: quiet.id }, hidden)
    await fixtures.createPcListing(catalog, { gameId: hiddenOnly.id, cpuId: cpu.id }, hidden)
    await fixtures.createPcListing(hiddenCatalog, { gameId: game.id, cpuId: cpu.id }, hidden)
  }

  return { brand, busy, quiet, empty, system, game, hiddenOnly, catalog, hiddenCatalog }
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

  it('shows the same counts in the app', async () => {
    const { brand, busy, quiet, empty } = scenario
    const counts = async (showNsfw?: boolean) => {
      const page = await devices.listMobile({ brandId: brand.id, page: 1, limit: 20 }, showNsfw)
      return new Map(page.devices.map((device) => [device.id, device.listingsCount]))
    }

    expect((await devices.byIdMobile(busy.id))?._count.listings).toBe(2)
    expect((await devices.byIdMobile(busy.id, true))?._count.listings).toBe(3)
    expect(await counts()).toEqual(
      new Map([
        [busy.id, 2],
        [quiet.id, 1],
        [empty.id, 0],
      ]),
    )
    expect((await counts(true)).get(busy.id)).toBe(3)
  })

  it('shows the same counts under most reported', async () => {
    const { busy, quiet, empty } = scenario
    const ours = [busy.id, quiet.id, empty.id]
    const trending = async (options?: { since?: Date; showNsfw?: boolean }) =>
      (await devices.getTrendingDevices(100_000, options))
        .filter((device) => ours.includes(device.id))
        .map((device) => [device.id, device.recentListingCount])

    expect(await trending()).toEqual([
      [busy.id, 2],
      [quiet.id, 1],
    ])
    expect(await trending({ showNsfw: true })).toEqual([
      [busy.id, 3],
      [quiet.id, 1],
    ])
    expect(await trending({ since: addDays(new Date(), 1) })).toEqual([])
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

    expect(listed.map((entry) => entry._count.listings)).toEqual([3, 0])
    expect(detail?._count.listings).toBe(3)
  })

  it('shows the same count in the app', async () => {
    const { emulator } = scenario.catalog
    const count = async (showNsfw?: boolean) => {
      const { emulators: listed } = await emulators.list(
        { search: emulator.name, limit: 20, sortField: 'listingCount', showNsfw },
        { minimal: true },
      )
      const detail = await emulators.byId(emulator.id, { minimal: true, showNsfw })
      return [listed[0]?._count.listings, detail?._count.listings]
    }

    expect(await count()).toEqual([3, 3])
    expect(await count(true)).toEqual([4, 4])
  })

  it('finds only emulators with public PC Reports', async () => {
    const { emulators: listed } = await emulators.list({
      search: prefix,
      limit: 20,
      reportType: 'pc',
    })

    expect(listed.map((entry) => entry.id)).toEqual([scenario.catalog.emulator.id])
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

  it('shows the same Handheld count in the app', async () => {
    const { system, game, hiddenOnly } = scenario
    const { games: listed } = await createBrowseGamesService(db).mobilePage(
      { systemId: system.id, limit: 20 },
      false,
    )
    const counts = new Map(listed.map((entry) => [entry.id, entry._count.listings]))

    expect(counts).toEqual(
      new Map([
        [game.id, 3],
        [hiddenOnly.id, 0],
      ]),
    )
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

describe('totals', () => {
  const lists = reportLists(db)
  const firstPage = { page: 1, limit: 1, approvalStatus: ApprovalStatus.APPROVED }

  it.each([false, true])('match the lists of a visitor, with adult games: %s', async (showNsfw) => {
    const visitor = { ...ANONYMOUS_VIEWER, showNsfw }
    const [totals, handheld, pc] = await Promise.all([
      lists.catalogCounts(showNsfw),
      lists.handheldPage(firstPage, visitor),
      lists.pcPage(firstPage, visitor),
    ])

    expect(totals.listings).toBe(handheld.pagination.total)
    expect(totals.pcListings).toBe(pc.pagination.total)
  })

  it('leave out adult games unless they are shown', async () => {
    const [safe, everything] = await Promise.all([lists.catalogCounts(), lists.catalogCounts(true)])

    expect(everything.listings).toBeGreaterThan(safe.listings)
    expect(everything.pcListings).toBeGreaterThan(safe.pcListings)
    expect(everything.games).toBeGreaterThan(safe.games)
  })
})

describe('report ratings', () => {
  const service = createReportRatingsService(db)

  it('counts public reports per rating for a device or an emulator', async () => {
    const { busy, catalog } = scenario
    const { label } = catalog.performance
    const count = async (filters: { deviceId?: string; emulatorId?: string }, showNsfw = false) =>
      (await service.counts(filters, showNsfw)).find((entry) => entry.label === label)?.count

    expect(await count({ deviceId: busy.id })).toBe(2)
    expect(await count({ deviceId: busy.id }, true)).toBe(3)
    expect(await count({ emulatorId: catalog.emulator.id })).toBe(3)
  })

  it('keeps ratings without a report, from the best to the worst', async () => {
    const ratings = await service.counts({ deviceId: scenario.empty.id }, false)
    const ranks = ratings.map((rating) => rating.rank)

    expect(ratings.every((rating) => rating.count === 0)).toBe(true)
    expect(ranks).toEqual(ranks.toSorted((a, b) => a - b))
    expect(ranks.length).toBeGreaterThan(0)
  })
})
