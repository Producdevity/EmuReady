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

const endpoints = [
  {
    name: 'website, handheld',
    creator: async (user: User) => {
      const input = await handheldInput()
      return () => handheldRouter.createCaller(context(user)).create(input)
    },
    countBy: (authorId: string) => db.listing.count({ where: { authorId } }),
  },
  {
    name: 'mobile API, handheld',
    creator: async (user: User) => {
      const input = await handheldInput()
      return () => mobileListingsRouter.createCaller(mobileContext(user)).create(input)
    },
    countBy: (authorId: string) => db.listing.count({ where: { authorId } }),
  },
  {
    name: 'website, PC',
    creator: async (user: User) => {
      const input = await pcInput()
      return () => pcRouter.createCaller(context(user)).create(input)
    },
    countBy: (authorId: string) => db.pcListing.count({ where: { authorId } }),
  },
  {
    name: 'mobile API, PC',
    creator: async (user: User) => {
      const input = await pcInput()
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
})
