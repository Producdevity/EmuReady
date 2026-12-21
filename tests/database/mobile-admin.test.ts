import { afterAll, describe, expect, it } from 'vitest'
import { mobileAdminRouter } from '@/server/api/routers/mobile/admin'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, AuditEntityType, NotificationEventType, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('mobile-admin')
const { db, prefix } = fixtures

afterAll(async () => {
  const users = await db.user.findMany({
    where: { clerkId: { startsWith: prefix } },
    select: { id: true },
  })
  const userIds = users.map((user) => user.id)
  await db.auditLog.deleteMany({
    where: { entityType: AuditEntityType.USER_BAN, targetUserId: { in: userIds } },
  })
  await db.notificationEvent.deleteMany({ where: { actorId: { in: userIds } } })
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

async function moderatorCaller(role: Role = Role.MODERATOR) {
  const moderator = await fixtures.createUser({ role })
  return { moderator, caller: callerFor(moderator, [PERMISSIONS.MANAGE_USERS]) }
}

function tomorrow() {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
}

describe('mobile admin game review queue', () => {
  it('pages pending games newest first and searches title and system name', async () => {
    const system = await fixtures.createSystem()
    const older = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedAt: new Date('2026-01-01'),
    })
    const newer = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedAt: new Date('2026-02-01'),
    })
    await fixtures.createGame({ systemId: system.id, status: ApprovalStatus.APPROVED })
    const admin = await fixtures.createUser({ role: Role.ADMIN })
    const caller = callerFor(admin, [PERMISSIONS.APPROVE_GAMES])

    const firstPage = await caller.getPendingGames({ search: system.name, page: 1, limit: 1 })
    const secondPage = await caller.getPendingGames({ search: system.name, page: 2, limit: 1 })
    const byTitle = await caller.getPendingGames({ search: older.title, page: 1, limit: 20 })

    expect(firstPage.games.map((game) => game.id)).toEqual([newer.id])
    expect(firstPage.games[0]).toEqual({
      id: newer.id,
      title: newer.title,
      imageUrl: null,
      isErotic: false,
      status: ApprovalStatus.PENDING,
      submittedAt: new Date('2026-02-01'),
      system: { id: system.id, name: system.name },
      submitter: null,
    })
    expect(firstPage.pagination).toMatchObject({ total: 2, page: 1, limit: 1 })
    expect(secondPage.games.map((game) => game.id)).toEqual([older.id])
    expect(byTitle.games.map((game) => game.id)).toEqual([older.id])
  })
})

describe('mobile admin user bans', () => {
  it('bans a user, records the event and lists the ban with its summary fields', async () => {
    const { moderator, caller } = await moderatorCaller()
    const target = await fixtures.createUser()

    const ban = await caller.createUserBan({ userId: target.id, reason: 'Spam' })

    expect(ban).toMatchObject({
      userId: target.id,
      reason: 'Spam',
      bannedById: moderator.id,
      expiresAt: null,
      isActive: true,
    })
    expect(ban.user).toEqual({ id: target.id, name: target.name, email: target.email })
    expect(ban.bannedBy).toEqual({ id: moderator.id, name: moderator.name })
    expect(ban).not.toHaveProperty('unbannedBy')
    const events = await db.notificationEvent.findMany({
      where: { type: NotificationEventType.USER_BANNED, actorId: moderator.id },
    })
    expect(events).toHaveLength(1)

    const active = await caller.getUserBans({ isActive: true, page: 1, limit: 100 })
    expect(active.bans.find((row) => row.id === ban.id)).toEqual(ban)
  })

  it('refuses a second active ban, a higher role and a past expiry', async () => {
    const { caller } = await moderatorCaller()
    const target = await fixtures.createUser()
    const admin = await fixtures.createUser({ role: Role.ADMIN })
    await caller.createUserBan({ userId: target.id, reason: 'Spam' })

    await expect(
      caller.createUserBan({ userId: target.id, reason: 'Again' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(caller.createUserBan({ userId: admin.id, reason: 'Spam' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      caller.createUserBan({
        userId: (await fixtures.createUser()).id,
        reason: 'Spam',
        expiresAt: new Date(Date.now() - 1000).toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(
      caller.createUserBan({ userId: crypto.randomUUID(), reason: 'Spam' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await db.userBan.count({ where: { userId: admin.id } })).toBe(0)
  })

  it('changes only the expiry of a ban', async () => {
    const { caller } = await moderatorCaller()
    const target = await fixtures.createUser()
    const ban = await caller.createUserBan({ userId: target.id, reason: 'Spam' })
    const expiresAt = tomorrow()

    const updated = await caller.updateUserBan({ banId: ban.id, expiresAt })

    expect(updated).toMatchObject({
      id: ban.id,
      expiresAt: new Date(expiresAt),
      isActive: true,
      user: { id: target.id },
    })
    await expect(caller.updateUserBan({ banId: ban.id, isActive: false })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    await expect(
      caller.updateUserBan({ banId: crypto.randomUUID(), expiresAt }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses staff below moderator, even with the permission to manage users', async () => {
    const moderator = await moderatorCaller()
    const developer = await moderatorCaller(Role.DEVELOPER)
    const target = await fixtures.createUser()

    await expect(
      developer.caller.createUserBan({ userId: target.id, reason: 'Spam' }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'You need to be at least a Moderator to ban users',
    })
    expect(await db.userBan.count({ where: { userId: target.id } })).toBe(0)

    const ban = await moderator.caller.createUserBan({ userId: target.id, reason: 'Spam' })
    await expect(
      developer.caller.updateUserBan({ banId: ban.id, expiresAt: tomorrow() }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'You need to be at least a Moderator to update bans',
    })
    expect(await db.userBan.findUnique({ where: { id: ban.id } })).toMatchObject({
      expiresAt: null,
    })
  })

  it('refuses a super admin banning themself', async () => {
    const { moderator, caller } = await moderatorCaller(Role.SUPER_ADMIN)

    await expect(
      caller.createUserBan({ userId: moderator.id, reason: 'self' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await db.userBan.count({ where: { userId: moderator.id } })).toBe(0)
  })

  it('keeps one active ban when two moderators ban the same user at once', async () => {
    const [first, second] = await Promise.all([moderatorCaller(), moderatorCaller()])
    const target = await fixtures.createUser()

    const results = await Promise.allSettled([
      first.caller.createUserBan({ userId: target.id, reason: 'spam' }),
      second.caller.createUserBan({ userId: target.id, reason: 'spam' }),
    ])

    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await db.userBan.count({ where: { userId: target.id, isActive: true } })).toBe(1)
  })
})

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
