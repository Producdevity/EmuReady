import { afterAll, describe, expect, it, vi } from 'vitest'
import { userBansRouter } from '@/server/api/routers/userBans'
import { PERMISSIONS } from '@/utils/permission-system'
import { AuditAction, AuditEntityType, NotificationEventType, Role } from '@orm/client'
import { createVoteFixtures } from './vote.fixtures'

const fixtures = createVoteFixtures('web-user-bans')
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

async function staffCaller(role: Role = Role.MODERATOR) {
  const staff = await fixtures.createUser({ role })
  const caller = userBansRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role,
        permissions: [PERMISSIONS.MANAGE_USER_BANS, PERMISSIONS.VIEW_USER_BANS],
        showNsfw: false,
      },
    },
  })
  return { staff, caller }
}

function eventCount(type: NotificationEventType, userId: string) {
  return db.notificationEvent.count({ where: { type, subjectId: userId } })
}

function nullifiedVoteCount(userId: string) {
  return db.vote.count({ where: { userId, nullifiedAt: { not: null } } })
}

async function waitForAudit(banId: string, action: AuditAction) {
  return vi.waitFor(async () => {
    const entry = await db.auditLog.findFirst({ where: { entityId: banId, action } })
    expect(entry).not.toBeNull()
    return entry
  })
}

describe('web user bans', () => {
  it('bans a user with vote nullification and restores the votes on lift', async () => {
    const { staff, caller } = await staffCaller()
    const target = await fixtures.createUser()
    const author = await fixtures.createUser()
    await fixtures.castHandheldVotes(target.id, author.id, [{ value: true }, { value: false }])

    const ban = await caller.create({ userId: target.id, reason: 'Spam', nullifyVotes: true })

    expect(ban).toMatchObject({
      userId: target.id,
      isActive: true,
      votesNullified: true,
      bannedBy: { id: staff.id, email: staff.email },
      unbannedBy: null,
    })
    expect(await caller.checkUserBanStatus({ userId: target.id })).toMatchObject({
      isBanned: true,
      ban: { id: ban.id },
    })
    expect(await nullifiedVoteCount(target.id)).toBe(2)
    expect(await eventCount(NotificationEventType.USER_BANNED, target.id)).toBe(1)
    await waitForAudit(ban.id, AuditAction.BAN)

    const lifted = await caller.lift({ id: ban.id, notes: 'Appeal accepted' })

    expect(lifted).toMatchObject({
      isActive: false,
      unbannedBy: { id: staff.id },
      notes: 'Unban notes: Appeal accepted',
    })
    expect(await nullifiedVoteCount(target.id)).toBe(0)
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)
    await waitForAudit(ban.id, AuditAction.UNBAN)
    await expect(caller.lift({ id: ban.id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('refuses self-bans, equal roles, past expiries, unknown users and a second ban', async () => {
    const { staff, caller } = await staffCaller()
    const peer = await fixtures.createUser({ role: Role.MODERATOR })
    const target = await fixtures.createUser()

    await expect(caller.create({ userId: staff.id, reason: 'self' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(caller.create({ userId: peer.id, reason: 'peer' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      caller.create({ userId: target.id, reason: 'past', expiresAt: new Date('2020-01-01') }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(
      caller.create({ userId: '00000000-0000-4000-a000-00000000dead', reason: 'unknown' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    await caller.create({ userId: target.id, reason: 'first' })
    await expect(caller.create({ userId: target.id, reason: 'second' })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })

  it('refuses staff below the role each action needs', async () => {
    const developer = await staffCaller(Role.DEVELOPER)
    const moderator = await staffCaller()
    const target = await fixtures.createUser()

    await expect(
      developer.caller.create({ userId: target.id, reason: 'spam' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    const ban = await moderator.caller.create({ userId: target.id, reason: 'spam' })
    await expect(developer.caller.update({ id: ban.id, reason: 'x' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(developer.caller.lift({ id: ban.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(moderator.caller.delete({ id: ban.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'You need to be at least an Admin to archive bans',
    })
  })

  it('refuses a target promoted between the first check and the transaction', async () => {
    const { caller } = await staffCaller()
    const target = await fixtures.createUser()
    const runTransaction = db.$transaction.bind(db)
    const transaction = vi
      .spyOn(db, '$transaction')
      .mockImplementationOnce(async (operation, options) => {
        await db.user.update({ where: { id: target.id }, data: { role: Role.MODERATOR } })
        return runTransaction(operation, options)
      })

    try {
      await expect(caller.create({ userId: target.id, reason: 'spam' })).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: 'You cannot ban a user with equal or higher role than yours',
      })
      expect(transaction).toHaveBeenCalledOnce()
    } finally {
      transaction.mockRestore()
    }
    expect(await db.userBan.count({ where: { userId: target.id } })).toBe(0)
  })

  it('updates only the given fields and leaves the status to lift', async () => {
    const { caller } = await staffCaller()
    const target = await fixtures.createUser()
    const ban = await caller.create({ userId: target.id, reason: 'spam', notes: 'first note' })

    expect(await caller.update({ id: ban.id, reason: 'harassment' })).toMatchObject({
      reason: 'harassment',
      notes: 'first note',
      isActive: true,
    })
    await expect(caller.update({ id: ban.id, isActive: false })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('lifts an active ban when archiving it and keeps who lifted an earlier one', async () => {
    const moderator = await staffCaller()
    const admin = await staffCaller(Role.ADMIN)
    const target = await fixtures.createUser()
    const active = await moderator.caller.create({ userId: target.id, reason: 'first' })

    expect(await admin.caller.delete({ id: active.id })).toMatchObject({
      isActive: false,
      unbannedById: admin.staff.id,
      notes: expect.stringContaining(`Archived by ${admin.staff.id}`),
    })
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)

    const second = await moderator.caller.create({ userId: target.id, reason: 'second' })
    const lifted = await moderator.caller.lift({ id: second.id })
    expect(await admin.caller.delete({ id: second.id })).toMatchObject({
      unbannedById: moderator.staff.id,
      unbannedAt: lifted.unbannedAt,
    })
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(2)
  })

  it('keeps one active ban when two moderators ban the same user at once', async () => {
    const [first, second] = await Promise.all([staffCaller(), staffCaller()])
    const target = await fixtures.createUser()

    const results = await Promise.allSettled([
      first.caller.create({ userId: target.id, reason: 'spam' }),
      second.caller.create({ userId: target.id, reason: 'spam' }),
    ])

    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await db.userBan.count({ where: { userId: target.id, isActive: true } })).toBe(1)
  })
})
