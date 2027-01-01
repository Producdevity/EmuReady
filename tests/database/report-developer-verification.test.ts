import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-verification')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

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

async function createDeveloper() {
  const developer = await fixtures.createUser({ role: Role.DEVELOPER })
  await db.verifiedDeveloper.create({
    data: { userId: developer.id, emulatorId: catalog.emulator.id },
  })
  return developer
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(async () => {
  await fixtures.cleanup()
})

const kinds = [
  {
    kind: 'handheld',
    createReport: async (authorId: string) => {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      const report = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId, status: ApprovalStatus.APPROVED },
      )
      return report.id
    },
    verify: async (user: User, reportId: string) =>
      (await listingsRouter.createCaller(context(user)).verify({ reportId })).id,
    remove: (user: User, verificationId: string) =>
      listingsRouter.createCaller(context(user)).removeVerification({ verificationId }),
    exists: async (verificationId: string) =>
      (await db.listingDeveloperVerification.count({ where: { id: verificationId } })) === 1,
  },
  {
    kind: 'pc',
    createReport: async (authorId: string) => {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      const report = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId, status: ApprovalStatus.APPROVED },
      )
      return report.id
    },
    verify: async (user: User, reportId: string) =>
      (await pcListingsRouter.createCaller(context(user)).verify({ reportId })).id,
    remove: (user: User, verificationId: string) =>
      pcListingsRouter.createCaller(context(user)).removeVerification({ verificationId }),
    exists: async (verificationId: string) =>
      (await db.pcListingDeveloperVerification.count({ where: { id: verificationId } })) === 1,
  },
]

describe.each(kinds)('$kind report developer verification', (kind) => {
  async function verifiedReport() {
    const [author, developer] = await Promise.all([fixtures.createUser(), createDeveloper()])
    const reportId = await kind.createReport(author.id)
    const verificationId = await kind.verify(developer, reportId)
    return { author, developer, reportId, verificationId }
  }

  function trustTotal(userId: string) {
    return db.trustActionLog
      .aggregate({ where: { userId }, _sum: { weight: true } })
      .then((result) => result._sum.weight ?? 0)
  }

  it('lets the developer remove their verification and reverses only its credit', async () => {
    const { author, developer, verificationId } = await verifiedReport()
    const creditForOne = await trustTotal(author.id)
    await kind.verify(developer, await kind.createReport(author.id))

    await expect(kind.remove(developer, verificationId)).resolves.toEqual({
      message: 'Verification removed successfully',
    })

    expect(await kind.exists(verificationId)).toBe(false)
    expect(creditForOne).toBeGreaterThan(0)
    expect(await trustTotal(author.id)).toBe(creditForOne)
  })

  it('credits the author for each developer who verifies the same report', async () => {
    const { author, reportId } = await verifiedReport()
    const creditForOne = await trustTotal(author.id)

    await kind.verify(await createDeveloper(), reportId)

    expect(creditForOne).toBeGreaterThan(0)
    expect(await trustTotal(author.id)).toBe(creditForOne * 2)
  })

  it("refuses another developer's removal", async () => {
    const { verificationId } = await verifiedReport()
    const otherDeveloper = await createDeveloper()

    await expect(kind.remove(otherDeveloper, verificationId)).rejects.toThrow(
      'You can only remove your own verifications',
    )
    expect(await kind.exists(verificationId)).toBe(true)
  })

  it("lets a moderator remove a developer's verification", async () => {
    const { verificationId } = await verifiedReport()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })

    await kind.remove(moderator, verificationId)

    expect(await kind.exists(verificationId)).toBe(false)
  })
})
