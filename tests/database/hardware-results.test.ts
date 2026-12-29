import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hardwareResultsRouter } from '@/features/reports/hardware-results/server/hardware-results.router'
import { publicHandheldReportsWhere } from '@/features/reports/server/report-list-where'
import { clearRatingCaches } from '@/server/utils/cache/instances'
import { nameToAddress } from '@/utils/catalog-address'
import { brandedName } from '@/utils/hardware-label'
import { ApprovalStatus, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('hardware-results')
const { db } = fixtures

type Device = Awaited<ReturnType<typeof createDevice>>
interface Row {
  id: string
  name: string
}

let system: Row
let secondSystem: Row
let best: Row
let popular: Row
let rare: Row
let unused: Row
let game: { id: string }
let secondGame: { id: string }
let brand: Row
let chip: Row
let device: Device
let sister: Device
let empty: Device
let author: User
let banned: User
const ratingIds = new Map<number, number>()

function caller(user?: User & { showNsfw: boolean }) {
  return hardwareResultsRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: user ? { user: { ...user, permissions: [] } } : null,
  })
}
const visitor = caller()

function createDevice(socId: string | null) {
  return fixtures
    .createDevice({ brandId: brand.id, socId })
    .then((row) => ({ ...row, name: brandedName({ ...row, brand }) }))
}

async function report(
  target: { emulator: Row; device?: Device; game?: { id: string } },
  ranks: number[],
  options: Parameters<typeof fixtures.createListing>[2] = {},
) {
  await db.listing.createMany({
    data: ranks.map((rank) => ({
      gameId: (target.game ?? game).id,
      deviceId: (target.device ?? device).id,
      emulatorId: target.emulator.id,
      performanceId: ratingIds.get(rank) ?? 0,
      authorId: author.id,
      status: ApprovalStatus.APPROVED,
      ...options,
    })),
  })
}

function times(count: number, rank: number): number[] {
  return Array.from({ length: count }, () => rank)
}

beforeAll(async () => {
  ;[author, banned] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
  await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
  ;[system, secondSystem, brand, chip] = await Promise.all([
    fixtures.createSystem(),
    fixtures.createSystem(),
    fixtures.createBrand(),
    fixtures.createSoc({ processNode: '4nm' }),
  ])
  const catalogs = await Promise.all(
    Array.from({ length: 4 }, () => fixtures.createReportCatalog()),
  )
  for (const [index, { performance }] of catalogs.entries()) {
    const rank = [1, 2, 5, 8][index] ?? 1
    await db.performanceScale.update({ where: { id: performance.id }, data: { rank } })
    ratingIds.set(rank, performance.id)
  }
  const [first, second, third, fourth] = catalogs
  if (!first || !second || !third || !fourth) throw new Error('Four catalogs are needed')
  best = first.emulator
  popular = second.emulator
  rare = third.emulator
  unused = fourth.emulator
  const supported = [
    { id: best.id, systems: [system, secondSystem] },
    { id: popular.id, systems: [system] },
    { id: rare.id, systems: [system] },
    { id: unused.id, systems: [system] },
  ]
  for (const { id, systems } of supported) {
    await db.emulator.update({
      where: { id },
      data: { systems: { connect: systems.map((entry) => ({ id: entry.id })) } },
    })
  }
  ;[game, secondGame] = await Promise.all([
    fixtures.createGame({ systemId: system.id }),
    fixtures.createGame({ systemId: secondSystem.id }),
  ])
  device = await createDevice(chip.id)
  sister = await createDevice(chip.id)
  empty = await createDevice(null)

  await report({ emulator: best, device: sister }, [...times(8, 1), ...times(1, 5)])
  await report({ emulator: best, device }, [1])
  await report({ emulator: best, device: sister, game: secondGame }, [2, 5])
  await report({ emulator: popular, device: sister }, [...times(12, 2), ...times(8, 8)])
  await report({ emulator: popular, device }, [...times(4, 2)])
  await report({ emulator: rare, device: sister }, [1, 1])
})

beforeEach(clearRatingCaches)
afterAll(fixtures.cleanup)

describe('what is counted', () => {
  async function countOnSister() {
    clearRatingCaches()
    const { own } = await visitor.device({ device: sister.id })
    return own.ratings.reduce((total, count) => total + count, 0)
  }

  it('is the same as on the public list of reports', async () => {
    const before = await countOnSister()
    const adultGame = await fixtures.createGame({ systemId: system.id, isErotic: true })
    const waitingGame = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
    })
    const target = { emulator: best, device: sister }
    await report(target, [1], { status: ApprovalStatus.PENDING })
    await report(target, [1], { status: ApprovalStatus.REJECTED })
    await report(target, [1], { deletedAt: new Date() })
    await report(target, [1], { authorId: banned.id })
    await report({ ...target, game: adultGame }, [1])
    await report({ ...target, game: waitingGame }, [1])

    expect(await countOnSister()).toBe(before)
    expect(before).toBe(
      await db.listing.count({ where: { deviceId: sister.id, ...publicHandheldReportsWhere() } }),
    )

    const adult = await caller({ ...author, showNsfw: true }).device({ device: sister.id })
    expect(adult.own.ratings[0]).toBe(
      await db.listing.count({
        where: {
          deviceId: sister.id,
          performance: { rank: 1 },
          ...publicHandheldReportsWhere(true),
        },
      }),
    )
    await db.listing.deleteMany({ where: { gameId: adultGame.id } })
  })

  it('includes the author of a ban that has ended and a report without an author', async () => {
    const before = await countOnSister()
    const returned = await fixtures.createUser()
    await db.userBan.create({
      data: { userId: returned.id, reason: 'Spam', expiresAt: new Date('2026-01-01') },
    })
    const target = { emulator: rare, device: sister, game: secondGame }
    await report(target, [8], { authorId: returned.id })
    await report(target, [8], { authorId: null })

    expect(await countOnSister()).toBe(before + 2)
    await db.listing.deleteMany({ where: { emulatorId: rare.id, gameId: secondGame.id } })
  })
})

describe('emulators', () => {
  it('are ranked per system by the share of good reports, with few reports last', async () => {
    const { systems, emulators } = await visitor.emulators({ deviceId: device.id })
    const results = systems.find((entry) => entry.id === system.id)

    expect(results).toMatchObject({ name: system.name, reportCount: 36 })
    expect(results?.allDevices.results).toEqual([
      { emulatorId: best.id, ratings: [9, 0, 0, 0, 1, 0, 0, 0] },
      { emulatorId: popular.id, ratings: [0, 16, 0, 0, 0, 0, 0, 8] },
      { emulatorId: rare.id, ratings: [2, 0, 0, 0, 0, 0, 0, 0] },
    ])
    expect(results?.onDevice.results.map((entry) => entry.emulatorId)).toEqual([
      popular.id,
      best.id,
    ])
    expect(emulators.find((entry) => entry.id === unused.id)).toMatchObject({
      address: nameToAddress(unused.name),
      systemIds: [system.id],
      reportCount: 0,
    })
  })

  it('name the most reported games that run well with the best one of a long ranking', async () => {
    const extra = await Promise.all(Array.from({ length: 5 }, () => fixtures.createReportCatalog()))
    const target = await fixtures.createSystem()
    for (const { emulator } of extra) {
      await db.emulator.update({
        where: { id: emulator.id },
        data: { systems: { connect: { id: target.id } } },
      })
    }
    const [first, second, third, poor, noCover] = await Promise.all(
      [...Array.from({ length: 4 }, () => '/cover.png'), null].map((imageUrl) =>
        fixtures.createGame({ systemId: target.id, imageUrl }),
      ),
    )
    const [winner, ...others] = extra.map(({ emulator }) => emulator)
    if (!winner || !first || !second || !third || !poor || !noCover) throw new Error('No fixtures')
    await report({ emulator: winner, game: first }, times(4, 1))
    await report({ emulator: winner, game: second }, times(3, 1))
    await report({ emulator: winner, game: third }, times(2, 2))
    await report({ emulator: winner, game: poor }, [...times(3, 1), ...times(3, 5)])
    await report({ emulator: winner, game: noCover }, times(9, 1))
    for (const emulator of others) await report({ emulator, game: first }, [1])

    clearRatingCaches()
    const { systems } = await visitor.emulators({ deviceId: sister.id })
    const results = systems.find((entry) => entry.id === target.id)

    expect(results?.allDevices.bestGames.map((entry) => entry.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ])
    expect(results?.onDevice.bestGames).toEqual([])
    await db.listing.deleteMany({ where: { game: { systemId: target.id } } })
  })

  it('leave the results of a device empty when none is chosen', async () => {
    const { systems } = await visitor.emulators()
    expect(systems.every((entry) => entry.onDevice.results.length === 0)).toBe(true)
  })
})

describe('one emulator', () => {
  it('has its results per device and per chip', async () => {
    const results = await visitor.emulator({ emulatorId: best.id, deviceId: device.id })

    expect(results.ratings).toEqual([9, 1, 0, 0, 2, 0, 0, 0])
    expect(results.onDevice).toMatchObject({ id: device.id, name: device.name, chip: chip.name })
    expect(results.devices.map((entry) => entry.id)).toEqual([sister.id, device.id])
    expect(results.chips).toEqual([
      {
        id: chip.id,
        name: chip.name,
        address: nameToAddress(chip.name),
        ratings: results.ratings,
      },
    ])
  })

  it('counts its public PC Reports', async () => {
    const [catalog, cpu] = await Promise.all([fixtures.createReportCatalog(), fixtures.createCpu()])
    const target = { gameId: game.id, cpuId: cpu.id }
    const publicReport = {
      emulatorId: best.id,
      authorId: author.id,
      performanceId: ratingIds.get(1),
    }
    await fixtures.createPcListing(catalog, target, publicReport)
    await fixtures.createPcListing(catalog, target, { ...publicReport, authorId: banned.id })
    await fixtures.createPcListing(catalog, target, {
      ...publicReport,
      status: ApprovalStatus.PENDING,
    })

    const results = await visitor.emulator({ emulatorId: best.id })
    expect(results.pcReportCount).toBe(1)
    expect(results.ratings.reduce((sum, n) => sum + n, 0)).toBe(13)
    const { emulators } = await visitor.emulators()
    expect(emulators.find((row) => row.id === best.id)).toMatchObject({
      reportCount: 13,
      _count: { listings: 12, pcListings: 1 },
    })
  })

  it('stands in its place between the emulators of the same system', async () => {
    const { alternatives } = await visitor.emulator({
      emulatorId: popular.id,
      deviceId: device.id,
    })

    expect(alternatives).toMatchObject([
      {
        system: { id: system.id },
        emulatorCount: 4,
        allDevices: [
          { place: 1, emulator: { id: best.id } },
          { place: 2, emulator: { id: popular.id } },
          { place: 3, emulator: { id: rare.id } },
        ],
        onDevice: [{ emulator: { id: popular.id } }, { emulator: { id: best.id } }],
      },
    ])
  })

  it('without reports still names the others', async () => {
    const results = await visitor.emulator({ emulatorId: unused.id })

    expect(results).toMatchObject({ onDevice: null, devices: [], chips: [] })
    expect(results.alternatives[0]?.allDevices).toHaveLength(3)
  })

  it('is refused when it does not exist', async () => {
    await expect(visitor.emulator({ emulatorId: crypto.randomUUID() })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})

describe('one device', () => {
  it('is found by its ID and by its address', async () => {
    const byId = await visitor.device({ device: device.id })

    expect(await visitor.device({ device: byId.address })).toEqual(byId)
    await expect(visitor.device({ device: 'no-such-device' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('has its systems, the best emulator of each and the results of its chip', async () => {
    const results = await visitor.device({ device: device.id })

    expect(results).toMatchObject({
      name: device.name,
      address: nameToAddress(device.name),
      brand: { name: brand.name },
      chip: { name: chip.name, process: '4nm', graphics: null, deviceCount: 2 },
    })
    expect(results.own.systems).toMatchObject([
      { id: system.id, best: { emulator: { id: popular.id }, ratings: [0, 4, 0, 0, 0, 0, 0, 0] } },
    ])
    expect(results.own.otherSystems.map((entry) => entry.id)).toContain(secondSystem.id)
    expect(results.sameChip?.systems.map((entry) => entry.id)).toEqual([system.id, secondSystem.id])
    expect(results.sameChip?.systems[0]?.best.emulator.id).toBe(best.id)
    expect(results.sameChipDevices.map((entry) => entry.id)).toEqual([sister.id])
  })

  it('has no second set of results when its chip has no other reports', async () => {
    const results = await visitor.device({ device: empty.id })

    expect(results).toMatchObject({
      chip: null,
      own: { systems: [], ratings: times(8, 0) },
      sameChip: null,
      sameChipDevices: [],
    })
  })
})

describe('devices', () => {
  const ids = (list: { devices: { id: string }[] }) => list.devices.map((entry) => entry.id)

  it('are found by brand and by chip, the most reported first', async () => {
    const [ofBrand, ofChip] = await Promise.all([
      visitor.devices({ brand: nameToAddress(brand.name) }),
      visitor.devices({ chip: nameToAddress(chip.name) }),
    ])

    expect(ids(ofBrand)).toEqual([sister.id, device.id, empty.id])
    expect(ofBrand).toMatchObject({ brand: { deviceCount: 3 }, chip: null })
    expect(ids(ofChip)).toEqual([sister.id, device.id])
    expect(ofChip).toMatchObject({ chip: { deviceCount: 2 } })
    expect(ofChip.chip?.ratings).toEqual(
      (await visitor.device({ device: device.id })).sameChip?.ratings,
    )
  })

  it('are found by every word of a search, also in the chip', async () => {
    const list = await visitor.devices({ search: `${chip.name} ${sister.modelName}`.toUpperCase() })

    expect(ids(list)).toEqual([sister.id])
    expect(ids(await visitor.devices({ search: `${brand.name} nothing` }))).toEqual([])
  })

  it('without reports are only in the list by name', async () => {
    const [groups, byReports, byName] = await Promise.all([
      visitor.deviceGroups(),
      visitor.devices(),
      visitor.devices({ order: 'name' }),
    ])

    expect(byReports.pagination.total).toBe(groups.ratedDeviceCount)
    expect(byName.pagination.total).toBe(groups.deviceCount)
    expect(groups.groups.find((entry) => entry.id === brand.id)).toMatchObject({ deviceCount: 3 })
  })
})
