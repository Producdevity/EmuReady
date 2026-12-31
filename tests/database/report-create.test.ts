import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { coreRouter as handheldRouter } from '@/server/api/routers/listings/core'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { coreRouter as pcRouter } from '@/server/api/routers/pcListings/core'
import { PERMISSIONS } from '@/utils/permission-system'
import { PcOs, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-create')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(async () => {
  await fixtures.cleanup()
})

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: [PERMISSIONS.CREATE_LISTING],
        showNsfw: false,
      },
    },
  }
}

function mobileContext(user: User) {
  return { ...context(user), apiKey: null, viewerId: user.id }
}

async function createSupportedGame() {
  const game = await fixtures.createGame()
  await db.emulator.update({
    where: { id: catalog.emulator.id },
    data: { systems: { connect: { id: game.systemId } } },
  })
  return game
}

async function handheldInput() {
  const [game, device] = await Promise.all([createSupportedGame(), fixtures.createDevice()])
  return {
    gameId: game.id,
    deviceId: device.id,
    emulatorId: catalog.emulator.id,
    performanceId: catalog.performance.id,
  }
}

async function pcInput() {
  const [game, cpu] = await Promise.all([createSupportedGame(), fixtures.createCpu()])
  return {
    gameId: game.id,
    cpuId: cpu.id,
    emulatorId: catalog.emulator.id,
    performanceId: catalog.performance.id,
    memorySize: 32,
    os: PcOs.WINDOWS,
    osVersion: '11',
  }
}

interface ReportChanges {
  gameId?: string
  notes?: string
}

const endpoints = [
  {
    name: 'website, handheld',
    creator: async (user: User, changes?: ReportChanges) => {
      const input = { ...(await handheldInput()), ...changes }
      return () => handheldRouter.createCaller(context(user)).create(input)
    },
    countBy: (authorId: string) => db.listing.count({ where: { authorId } }),
  },
  {
    name: 'mobile API, handheld',
    creator: async (user: User, changes?: ReportChanges) => {
      const input = { ...(await handheldInput()), ...changes }
      return () => mobileListingsRouter.createCaller(mobileContext(user)).create(input)
    },
    countBy: (authorId: string) => db.listing.count({ where: { authorId } }),
  },
  {
    name: 'website, PC',
    creator: async (user: User, changes?: ReportChanges) => {
      const input = { ...(await pcInput()), ...changes }
      return () => pcRouter.createCaller(context(user)).create(input)
    },
    countBy: (authorId: string) => db.pcListing.count({ where: { authorId } }),
  },
  {
    name: 'mobile API, PC',
    creator: async (user: User, changes?: ReportChanges) => {
      const input = { ...(await pcInput()), ...changes }
      return () => mobilePcListingsRouter.createCaller(mobileContext(user)).create(input)
    },
    countBy: (authorId: string) => db.pcListing.count({ where: { authorId } }),
  },
]

describe.each(endpoints)('creating a report: $name', (endpoint) => {
  it('accepts a second report for the same game, hardware and emulator', async () => {
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const create = await endpoint.creator(author)

    const first = await create()
    const second = await create()

    expect(second.id).not.toBe(first.id)
    expect(await endpoint.countBy(author.id)).toBe(2)
  })

  it('refuses an emulator that does not support the system of the game', async () => {
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const game = await fixtures.createGame()
    const create = await endpoint.creator(author, { gameId: game.id })

    await expect(create()).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: expect.stringContaining('does not support'),
    })
    expect(await endpoint.countBy(author.id)).toBe(0)
  })

  it('refuses spam in the notes', async () => {
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const create = await endpoint.creator(author, {
      notes: 'Click here for free money and connect wallet to claim your airdrop',
    })

    await expect(create()).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: expect.stringContaining('Spam detected'),
    })
    expect(await endpoint.countBy(author.id)).toBe(0)
  })
})

it.each([
  ['website', pcRouter],
  ['mobile API', mobilePcListingsRouter],
])('keeps the graphics card of a new PC report: %s', async (_, router) => {
  const author = await fixtures.createUser({ role: Role.AUTHOR })
  const gpu = await fixtures.createGpu()
  const input = { ...(await pcInput()), gpuId: gpu.id }

  const { id } = await router.createCaller(mobileContext(author)).create(input)

  expect(await db.pcListing.findUniqueOrThrow({ where: { id } })).toMatchObject({ gpuId: gpu.id })
})

const CLEARED = { notes: null, customFieldValues: null }

const kinds = [
  {
    kind: 'handheld',
    create: async (user: User) => {
      const input = { ...(await handheldInput()), ...CLEARED }
      const { id } = await handheldRouter.createCaller(context(user)).create(input)
      return db.listing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } })
    },
    clear: async (user: User, id: string, performanceId: number) => {
      await handheldRouter.createCaller(context(user)).update({ id, performanceId, ...CLEARED })
      return db.listing.findUniqueOrThrow({ where: { id } })
    },
    setNotes: (id: string) => db.listing.update({ where: { id }, data: { notes: 'Old notes' } }),
  },
  {
    kind: 'pc',
    create: async (user: User) => {
      const input = { ...(await pcInput()), gpuId: null, ...CLEARED }
      const { id } = await pcRouter.createCaller(context(user)).create(input)
      return db.pcListing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } })
    },
    clear: async (user: User, id: string, performanceId: number) => {
      const system = { memorySize: 32, os: PcOs.WINDOWS, osVersion: '11' }
      await pcRouter
        .createCaller(context(user))
        .update({ id, performanceId, ...system, ...CLEARED })
      return db.pcListing.findUniqueOrThrow({ where: { id } })
    },
    setNotes: (id: string) => db.pcListing.update({ where: { id }, data: { notes: 'Old notes' } }),
  },
]

describe.each(kinds)('empty fields of a $kind report', (kind) => {
  it('creates a report from null notes and settings', async () => {
    const author = await fixtures.createUser({ role: Role.AUTHOR })

    expect(await kind.create(author)).toMatchObject({ notes: null, customFieldValues: [] })
  })

  it('clears the notes when an edit sends null', async () => {
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const report = await kind.create(author)
    await kind.setNotes(report.id)

    expect(await kind.clear(author, report.id, report.performanceId)).toMatchObject({ notes: null })
  })
})
