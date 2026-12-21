import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { CustomFieldType, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-config')
const db = fixtures.db
const CONFIG_EMULATOR = 'Azahar'
const SETTING = 'internal_resolution'

let createdEmulatorId: string | null = null
let createdSettingId: string | null = null
let reportIds: { handheld: string; pc: string }
let users: Record<'admin' | 'verified' | 'unverified' | 'moderator' | 'user', User>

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
        permissions: [],
        showNsfw: false,
      },
    },
  }
}

const endpoints = [
  {
    kind: 'handheld' as const,
    configFile: (user: User, id: string) =>
      listingsRouter.createCaller(context(user)).getListingConfig({ id }),
  },
  {
    kind: 'pc' as const,
    configFile: (user: User, id: string) =>
      pcListingsRouter.createCaller(context(user)).getConfig({ id }),
  },
]

beforeAll(async () => {
  const existing = await db.emulator.findUnique({ where: { name: CONFIG_EMULATOR } })
  const emulator = existing ?? (await db.emulator.create({ data: { name: CONFIG_EMULATOR } }))
  createdEmulatorId = existing ? null : emulator.id
  const performance = await db.performanceScale.create({
    data: { label: fixtures.nextName('performance'), rank: 1 },
  })
  const catalog = { emulator, performance }

  users = {
    admin: await fixtures.createUser({ role: Role.ADMIN }),
    verified: await fixtures.createUser({ role: Role.DEVELOPER }),
    unverified: await fixtures.createUser({ role: Role.DEVELOPER }),
    moderator: await fixtures.createUser({ role: Role.MODERATOR }),
    user: await fixtures.createUser(),
  }
  await db.verifiedDeveloper.create({
    data: { userId: users.verified.id, emulatorId: emulator.id },
  })

  const author = await fixtures.createUser()
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  reportIds = {
    handheld: (
      await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId: author.id },
      )
    ).id,
    pc: (
      await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId: author.id },
      )
    ).id,
  }
  const existingSetting = await db.customFieldDefinition.findUnique({
    where: { emulatorId_name: { emulatorId: emulator.id, name: SETTING } },
  })
  const definition =
    existingSetting ??
    (await db.customFieldDefinition.create({
      data: {
        emulatorId: emulator.id,
        name: SETTING,
        label: 'Resolution',
        type: CustomFieldType.SELECT,
        options: [{ value: '3', label: '3x' }],
      },
    }))
  createdSettingId = existingSetting ? null : definition.id
  const answer = { customFieldDefinitionId: definition.id, value: '3' }
  await db.listingCustomFieldValue.create({ data: { listingId: reportIds.handheld, ...answer } })
  await db.pcListingCustomFieldValue.create({ data: { pcListingId: reportIds.pc, ...answer } })
})

afterAll(async () => {
  await db.listing.deleteMany({ where: { id: reportIds.handheld } })
  await db.pcListing.deleteMany({ where: { id: reportIds.pc } })
  await db.verifiedDeveloper.deleteMany({ where: { userId: users.verified.id } })
  if (createdSettingId) {
    await db.customFieldDefinition.delete({ where: { id: createdSettingId } })
  }
  if (createdEmulatorId) await db.emulator.delete({ where: { id: createdEmulatorId } })
  await fixtures.cleanup()
})

describe.each(endpoints)('$kind report config file', (endpoint) => {
  it('gives admins and verified developers the file with the report summary', async () => {
    for (const user of [users.admin, users.verified]) {
      const file = await endpoint.configFile(user, reportIds[endpoint.kind])
      expect(file).toMatchObject({
        type: 'azahar',
        filename: `azahar-${reportIds[endpoint.kind]}.ini`,
        listing: { id: reportIds[endpoint.kind], emulator: CONFIG_EMULATOR },
      })
      expect(file.content).toBe('[Renderer]\nresolution_factor=3')
    }
  })

  it('refuses developers not verified for the emulator, moderators and users', async () => {
    await expect(
      endpoint.configFile(users.unverified, reportIds[endpoint.kind]),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      endpoint.configFile(users.moderator, reportIds[endpoint.kind]),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(endpoint.configFile(users.user, reportIds[endpoint.kind])).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('hides the file of a deleted report', async () => {
    const id = reportIds[endpoint.kind]
    const setDeletedAt = async (deletedAt: Date | null) => {
      await db.listing.updateMany({ where: { id }, data: { deletedAt } })
      await db.pcListing.updateMany({ where: { id }, data: { deletedAt } })
    }
    await setDeletedAt(new Date())
    try {
      await expect(endpoint.configFile(users.verified, id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      })
    } finally {
      await setDeletedAt(null)
    }
  })

  it('reports a missing report as not found', async () => {
    await expect(endpoint.configFile(users.admin, randomUUID())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
