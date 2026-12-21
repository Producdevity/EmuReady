import { afterAll, describe, expect, it } from 'vitest'
import { mobileAdminRouter } from '@/server/api/routers/mobile/admin'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('mobile-admin')
const { db, prefix } = fixtures

afterAll(async () => {
  const users = await db.user.findMany({
    where: { clerkId: { startsWith: prefix } },
    select: { id: true },
  })
  await db.notificationEvent.deleteMany({
    where: { actorId: { in: users.map((user) => user.id) } },
  })
  await fixtures.cleanup()
})

function callerFor(user: { id: string; role: Role }, permissions: string[]) {
  return mobileAdminRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: {
      user: {
        id: user.id,
        name: 'Moderator',
        email: 'moderator@example.invalid',
        role: user.role,
        permissions,
        showNsfw: false,
      },
    },
  })
}

describe('mobile admin report review', () => {
  async function pendingHandheldReport() {
    const catalog = await fixtures.createReportCatalog()
    const author = await fixtures.createUser()
    const report = await fixtures.createListing(
      catalog,
      { gameId: (await fixtures.createGame()).id, deviceId: (await fixtures.createDevice()).id },
      { authorId: author.id, status: ApprovalStatus.PENDING },
    )
    return { report, emulatorId: catalog.emulator.id }
  }

  async function statusOf(id: string) {
    const report = await db.listing.findUniqueOrThrow({ where: { id }, select: { status: true } })
    return report.status
  }

  it('refuses a developer who is not verified for the emulator, like the web review', async () => {
    const { report } = await pendingHandheldReport()
    const developer = await fixtures.createUser({ role: Role.DEVELOPER })
    const caller = callerFor(developer, [])

    await expect(caller.approveListing({ listingId: report.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      caller.rejectListing({ listingId: report.id, notes: 'not verified' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await statusOf(report.id)).toBe(ApprovalStatus.PENDING)
  })

  it('refuses a user who holds the approval permission without a developer role', async () => {
    const { report } = await pendingHandheldReport()
    const user = await fixtures.createUser({ role: Role.USER })
    const caller = callerFor(user, [PERMISSIONS.APPROVE_LISTINGS])

    await expect(caller.approveListing({ listingId: report.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(await statusOf(report.id)).toBe(ApprovalStatus.PENDING)
  })

  it('lets a verified developer without the approval permission review their emulator', async () => {
    const { report, emulatorId } = await pendingHandheldReport()
    const developer = await fixtures.createUser({ role: Role.DEVELOPER })
    await db.verifiedDeveloper.create({ data: { userId: developer.id, emulatorId } })
    const caller = callerFor(developer, [])

    const queue = await caller.getPendingListings({ page: 1, limit: 50 })
    expect(queue.listings.map((listing) => listing.id)).toContain(report.id)
    await caller.approveListing({ listingId: report.id })

    expect(await statusOf(report.id)).toBe(ApprovalStatus.APPROVED)
  })

  it('lets a moderator review any report', async () => {
    const { report } = await pendingHandheldReport()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const caller = callerFor(moderator, [PERMISSIONS.APPROVE_LISTINGS])

    await caller.rejectListing({ listingId: report.id, notes: 'duplicate' })

    expect(await statusOf(report.id)).toBe(ApprovalStatus.REJECTED)
  })
})
