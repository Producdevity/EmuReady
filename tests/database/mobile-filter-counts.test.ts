import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { invalidateBrowsedGames } from '@/server/utils/cache/instances'
import { ApprovalStatus, PcOs, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('mobile-filter-counts')
const { db } = fixtures

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let poor: { id: number }

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  poor = await db.performanceScale.create({ data: { label: fixtures.nextName('poor'), rank: 4 } })
})

afterAll(fixtures.cleanup)

function context(user: User | null, showNsfw = false) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw } } : null,
  }
}

function handheld(user: User | null = null, showNsfw = false) {
  return mobileListingsRouter.createCaller(context(user, showNsfw))
}

function pc(user: User | null = null, showNsfw = false) {
  return mobilePcListingsRouter.createCaller(context(user, showNsfw))
}

function games(user: User | null = null, showNsfw = false) {
  return mobileGamesRouter.createCaller(context(user, showNsfw))
}

function counts(perfect: number, poorCount = 0) {
  return [perfect, 0, 0, poorCount, 0, 0, 0, 0]
}

async function twoSystems() {
  const [first, second] = await Promise.all([fixtures.createSystem(), fixtures.createSystem()])
  const [firstGame, secondGame] = await Promise.all([
    fixtures.createGame({ systemId: first.id }),
    fixtures.createGame({ systemId: second.id }),
  ])
  return { first, second, firstGame, secondGame, systemIds: [first.id, second.id] }
}

describe('listings.filterCounts', () => {
  async function reports() {
    const systems = await twoSystems()
    const [soc, otherSoc] = await Promise.all([fixtures.createSoc(), fixtures.createSoc()])
    const [mine, twin, other, emulator] = await Promise.all([
      fixtures.createDevice({ socId: soc.id }),
      fixtures.createDevice({ socId: soc.id }),
      fixtures.createDevice({ socId: otherSoc.id }),
      db.emulator.create({ data: { name: fixtures.nextName('emulator') } }),
    ])
    const add = (gameId: string, deviceId: string, options = {}) =>
      fixtures.createListing(catalog, { gameId, deviceId }, options)
    await add(systems.firstGame.id, mine.id)
    await add(systems.firstGame.id, mine.id, { performanceId: poor.id })
    await add(systems.firstGame.id, twin.id, { emulatorId: emulator.id })
    await add(systems.secondGame.id, mine.id, { emulatorId: emulator.id })
    await add(systems.secondGame.id, other.id, { performanceId: poor.id })
    return { ...systems, soc, otherSoc, mine, twin, other, emulator }
  }

  it('narrows the options of every filter by the choices of the others only', async () => {
    const { first, second, systemIds, soc, otherSoc, mine, twin, other, emulator } = await reports()

    const onDevice = await handheld().filterCounts({ systemIds, deviceIds: [mine.id] })
    const withEmulator = await handheld().filterCounts({
      systemIds: [second.id],
      emulatorIds: [emulator.id],
    })

    expect(onDevice.systems).toEqual({ [first.id]: counts(1, 1), [second.id]: counts(1) })
    expect(onDevice.emulators).toEqual({
      [catalog.emulator.id]: counts(1, 1),
      [emulator.id]: counts(1),
    })
    expect(onDevice.devices).toEqual({
      [mine.id]: counts(2, 1),
      [twin.id]: counts(1),
      [other.id]: counts(0, 1),
    })
    expect(onDevice.socs[soc.id]).toEqual(counts(3, 1))
    expect(onDevice.socs[otherSoc.id]).toEqual(counts(2, 2))
    const list = await handheld().get({ systemIds, deviceIds: [mine.id], socIds: [otherSoc.id] })
    expect(list.pagination.total).toBe(4)

    expect(withEmulator.systems).toEqual({ [first.id]: counts(1), [second.id]: counts(1) })
    expect(withEmulator.emulators).toEqual({
      [catalog.emulator.id]: counts(0, 1),
      [emulator.id]: counts(1),
    })
    expect(withEmulator.devices).toEqual({ [mine.id]: counts(1) })
  })

  it('counts the reports that the list shows for each option and rating', async () => {
    const { first, systemIds, soc, mine, twin, other, emulator } = await reports()
    const chosen = { systemIds, emulatorIds: [emulator.id], deviceIds: [mine.id] }
    const total = async (input: Parameters<ReturnType<typeof handheld>['get']>[0]) => {
      const list = (performanceId: number) =>
        handheld().get({ ...input, performanceIds: [performanceId] })
      const [perfect, poorOnes] = await Promise.all([list(catalog.performance.id), list(poor.id)])
      return counts(perfect.pagination.total, poorOnes.pagination.total)
    }

    const answer = await handheld().filterCounts(chosen)

    expect(answer.systems[first.id] ?? counts(0)).toEqual(
      await total({ ...chosen, systemIds: [first.id] }),
    )
    for (const id of [catalog.emulator.id, emulator.id]) {
      expect(answer.emulators[id] ?? counts(0)).toEqual(
        await total({ ...chosen, emulatorIds: [id] }),
      )
    }
    for (const id of [mine.id, twin.id, other.id]) {
      expect(answer.devices[id] ?? counts(0)).toEqual(await total({ ...chosen, deviceIds: [id] }))
    }
    expect(answer.socs[soc.id]).toEqual(await total({ ...chosen, deviceIds: [], socIds: [soc.id] }))
  })

  it('searches what the list searches', async () => {
    const { firstGame, first, mine } = await reports()
    await fixtures.createListing(
      catalog,
      { gameId: firstGame.id, deviceId: mine.id },
      { notes: 'Stutters in the quarry' },
    )

    const found = await handheld().filterCounts({ systemIds: [first.id], search: 'quarry' })

    expect(found.devices).toEqual({ [mine.id]: counts(1) })
  })
})

describe('pcListings.filterCounts', () => {
  it('narrows the options of every filter by the choices of the others only', async () => {
    const { first, firstGame, second, secondGame, systemIds } = await twoSystems()
    const [cpu, otherCpu, gpu] = await Promise.all([
      fixtures.createCpu(),
      fixtures.createCpu(),
      fixtures.createGpu(),
    ])
    const add = (gameId: string, cpuId: string, options = {}) =>
      fixtures.createPcListing(catalog, { gameId, cpuId }, options)
    await add(firstGame.id, cpu.id, { gpuId: gpu.id })
    await add(firstGame.id, cpu.id, { performanceId: poor.id })
    await add(secondGame.id, otherCpu.id, { gpuId: gpu.id, os: PcOs.WINDOWS })

    const all = await pc().filterCounts({ systemIds })
    const onLinux = await pc().filterCounts({ systemIds, osList: [PcOs.LINUX] })

    expect(all).toEqual({
      systems: expect.objectContaining({ [first.id]: counts(1, 1), [second.id]: counts(1) }),
      emulators: { [catalog.emulator.id]: counts(2, 1) },
      gpus: { [gpu.id]: counts(2) },
      cpus: { [cpu.id]: counts(1, 1), [otherCpu.id]: counts(1) },
      os: { [PcOs.LINUX]: counts(1, 1), [PcOs.WINDOWS]: counts(1) },
    })
    expect(onLinux.gpus).toEqual({ [gpu.id]: counts(1) })
    expect(onLinux.cpus).toEqual({ [cpu.id]: counts(1, 1) })
    expect(onLinux.os).toEqual(all.os)
  })
})

const kinds = [
  {
    route: 'listings.filterCounts',
    createHardware: async () => (await fixtures.createDevice()).id,
    createReport: (gameId: string, deviceId: string, options: object) =>
      fixtures.createListing(catalog, { gameId, deviceId }, options),
    systems: async (viewer: User | null, showNsfw?: boolean) =>
      (await handheld(viewer, showNsfw).filterCounts()).systems,
  },
  {
    route: 'pcListings.filterCounts',
    createHardware: async () => (await fixtures.createCpu()).id,
    createReport: (gameId: string, cpuId: string, options: object) =>
      fixtures.createPcListing(catalog, { gameId, cpuId }, options),
    systems: async (viewer: User | null, showNsfw?: boolean) =>
      (await pc(viewer, showNsfw).filterCounts()).systems,
  },
]

describe.each(kinds)('$route', (kind) => {
  it('counts only the reports a viewer may see', async () => {
    const [viewer, author, banned, blocked] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
    await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } })
    const system = await fixtures.createSystem()
    const [game, adultGame, hardware] = await Promise.all([
      fixtures.createGame({ systemId: system.id }),
      fixtures.createGame({ systemId: system.id, isErotic: true }),
      kind.createHardware(),
    ])
    await Promise.all([
      kind.createReport(game.id, hardware, { authorId: author.id }),
      kind.createReport(game.id, hardware, { authorId: blocked.id }),
      kind.createReport(game.id, hardware, { authorId: banned.id }),
      kind.createReport(game.id, hardware, { authorId: author.id, deletedAt: new Date() }),
      kind.createReport(game.id, hardware, {
        authorId: viewer.id,
        status: ApprovalStatus.PENDING,
      }),
      kind.createReport(adultGame.id, hardware, { authorId: author.id }),
    ])

    expect((await kind.systems(null))[system.id]).toEqual(counts(2))
    expect((await kind.systems(viewer))[system.id]).toEqual(counts(1))
    expect((await kind.systems(viewer, true))[system.id]).toEqual(counts(2))
  })
})

describe('games.filterCounts', () => {
  it('counts the games of a system by their rating on the device', async () => {
    const { first, second, firstGame, secondGame } = await twoSystems()
    const [unrated, device, other] = await Promise.all([
      fixtures.createGame({ systemId: first.id }),
      fixtures.createDevice(),
      fixtures.createDevice(),
    ])
    const add = (gameId: string, deviceId: string, options = {}) =>
      fixtures.createListing(catalog, { gameId, deviceId }, options)
    await add(firstGame.id, device.id)
    await add(firstGame.id, device.id, { performanceId: poor.id })
    await add(secondGame.id, device.id)
    await add(unrated.id, other.id)
    await fixtures.createGame({ systemId: first.id, status: ApprovalStatus.PENDING })

    const { systems } = await games().filterCounts({ deviceId: device.id })
    const everywhere = await games().filterCounts()
    const { verdicts } = await games().verdicts({
      gameIds: [firstGame.id, secondGame.id, unrated.id],
      deviceId: device.id,
    })

    expect(systems[first.id]).toEqual({ total: 2, ratings: counts(0, 1) })
    expect(systems[second.id]).toEqual({ total: 1, ratings: counts(1) })
    expect(everywhere.systems[first.id]).toEqual({ total: 2, ratings: counts(1, 1) })
    expect(verdicts.map(({ scope, rank, reportCount }) => [scope, rank, reportCount])).toEqual([
      ['device', 4, 2],
      ['device', 1, 1],
      [null, null, 0],
    ])
    expect(systems[first.id]?.total).toBe(
      (await games().get({ systemId: first.id })).pagination.total,
    )
  })

  it('leaves out games the viewer does not see and what the search does not find', async () => {
    const [viewer, blocked] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } })
    const system = await fixtures.createSystem()
    const [zelda, device] = await Promise.all([
      fixtures.createGame({ systemId: system.id, normalizedTitle: 'zelda dragon' }),
      fixtures.createDevice(),
      fixtures.createGame({ systemId: system.id, normalizedTitle: 'metal quest', isErotic: true }),
      fixtures.createGame({
        systemId: system.id,
        status: ApprovalStatus.PENDING,
        submittedBy: viewer.id,
      }),
    ])
    await fixtures.createListing(
      catalog,
      { gameId: zelda.id, deviceId: device.id },
      { authorId: blocked.id },
    )
    invalidateBrowsedGames([device.id])
    const ask = async (user: User | null, showNsfw: boolean, search = '') =>
      (await games(user, showNsfw).filterCounts({ deviceId: device.id, search })).systems[system.id]

    expect(await ask(null, false)).toEqual({ total: 1, ratings: counts(1) })
    expect(await ask(viewer, false)).toEqual({ total: 1, ratings: counts(1) })
    expect(await ask(viewer, true)).toEqual({ total: 2, ratings: counts(1) })
    const { verdicts } = await games(viewer).verdicts({ gameIds: [zelda.id], deviceId: device.id })
    expect(verdicts.map(({ rank }) => rank)).toEqual([1])
    expect(await ask(null, false, 'Drágon zel')).toEqual({ total: 1, ratings: counts(1) })
    expect(await ask(null, false, 'metal')).toBeUndefined()
  })
})
