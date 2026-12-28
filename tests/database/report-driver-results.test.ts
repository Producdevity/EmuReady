import { afterAll, describe, expect, it, vi } from 'vitest'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { mobileRouter } from '@/server/api/routers/mobile'
import { ApprovalStatus, CustomFieldType, type Prisma, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-driver-results')
const { db } = fixtures
const turnip = '[KIMCHI Turnip] v26 R8|||Turnip_R8.zip'
const fileId = 'KIMCHI Turnip|||Turnip_R8.zip'
const system = 'Default System Driver'

afterAll(fixtures.cleanup)

function caller(user?: User, showNsfw = false) {
  return mobileRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw } } : null,
  }).drivers
}

function field(emulatorId: string, name: string) {
  return db.customFieldDefinition.create({
    data: { emulatorId, name, label: 'Driver Version', type: CustomFieldType.TEXT },
  })
}

async function setup() {
  const catalog = await fixtures.createReportCatalog()
  const emulatorId = catalog.emulator.id
  const soc = await fixtures.createSoc()
  const device = await fixtures.createDevice({ socId: soc.id })
  const game = await fixtures.createGame()
  const driver = await field(emulatorId, DRIVER_VERSION_FIELD_NAME)
  const worst = await db.performanceScale.create({
    data: { label: fixtures.nextName('rating'), rank: 8 },
  })

  async function report(
    authorId: string | null,
    value: string,
    options: Partial<Prisma.ListingUncheckedCreateInput> = {},
    definition = driver,
  ) {
    const listing = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId, ...options },
    )
    await db.listingCustomFieldValue.create({
      data: { listingId: listing.id, customFieldDefinitionId: definition.id, value },
    })
  }
  return { report, worst, input: { socId: soc.id, emulatorId } }
}

function row(id: string, best: number, worst = 0) {
  return {
    fileId: id,
    people: best + worst,
    counts: { 1: best, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: worst },
  }
}

describe('drivers.results', () => {
  it('counts each author once per exact source and file across games and devices on the chip', async () => {
    const { report, worst, input } = await setup()
    const first = await fixtures.createUser()
    const second = await fixtures.createUser()
    const sibling = await fixtures.createDevice({ socId: input.socId })
    const otherGame = await fixtures.createGame()
    await report(first.id, '[KIMCHI Turnip] R8 (Turnip_R8.zip)|||Turnip_R8.zip', {
      deviceId: sibling.id,
      gameId: otherGame.id,
      performanceId: worst.id,
      createdAt: new Date('2026-02-01'),
    })
    await report(first.id, turnip, { createdAt: new Date('2026-01-01') })
    await report(second.id, turnip)
    await report(first.id, '[Mr. Purple Turnip] R8|||Turnip_R8.zip')
    await report(first.id, '[KIMCHI Turnip] R8|||turnip_R8.zip')
    await report(first.id, system)
    await report(second.id, system)

    const results = await caller().results(input)
    expect(results).toHaveLength(4)
    expect(results).toEqual(
      expect.arrayContaining([
        row(fileId, 1, 1),
        row('Mr. Purple Turnip|||Turnip_R8.zip', 1),
        row('KIMCHI Turnip|||turnip_R8.zip', 1),
        row('system', 2),
      ]),
    )
  })

  it('filters before choosing the newest report and never includes private moderation results', async () => {
    const { report, worst, input } = await setup()
    const author = await fixtures.createUser()
    const banned = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
    const adult = await fixtures.createGame({ isErotic: true })
    const pending = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const device = await fixtures.createDevice({ socId: (await fixtures.createSoc()).id })
    const other = await fixtures.createReportCatalog()
    const otherDriver = await field(other.emulator.id, DRIVER_VERSION_FIELD_NAME)
    await report(author.id, turnip, { createdAt: new Date('2025-01-01'), performanceId: worst.id })
    await report(author.id, turnip, { deletedAt: new Date() })
    await report(author.id, turnip, { status: ApprovalStatus.PENDING })
    await report(author.id, turnip, { status: ApprovalStatus.REJECTED })
    await report(author.id, turnip, { gameId: pending.id })
    await report(author.id, turnip, { gameId: adult.id })
    await report(author.id, turnip, { deviceId: device.id })
    await report(author.id, turnip, { emulatorId: other.emulator.id }, otherDriver)
    await report(author.id, system, {}, otherDriver)
    await report(banned.id, turnip)
    await report(null, turnip)

    for (const viewer of [undefined, author, banned, moderator]) {
      await expect(caller(viewer).results(input)).resolves.toEqual([row(fileId, 0, 1)])
    }
    await expect(caller(author, true).results(input)).resolves.toEqual([row(fileId, 1)])
  })

  it('respects blocks in both directions and changes in visibility between requests', async () => {
    const { report, input } = await setup()
    const reader = await fixtures.createUser()
    const blocked = await fixtures.createUser()
    const blocker = await fixtures.createUser()
    await report(blocked.id, system)
    await report(blocker.id, system)
    const signedIn = caller(reader)
    await expect(signedIn.results(input)).resolves.toEqual([row('system', 2)])
    await db.userBlock.createMany({
      data: [
        { blockerId: reader.id, blockedId: blocked.id },
        { blockerId: blocker.id, blockedId: reader.id },
      ],
    })
    await expect(signedIn.results(input)).resolves.toEqual([])
    await expect(caller().results(input)).resolves.toEqual([row('system', 2)])
  })

  it('ignores typed answers, non-Android and unrelated fields', async () => {
    const { report, input } = await setup()
    const author = await fixtures.createUser()
    for (const value of ['Turnip R8', 'Turnip_R8.zip', 'N/A', 'System default', '']) {
      await report(author.id, value)
    }
    for (const name of ['gpu_driver', 'driver_version', 'audio_driver']) {
      await report(author.id, turnip, {}, await field(input.emulatorId, name))
    }
    await expect(caller().results(input)).resolves.toEqual([])
  })
})
