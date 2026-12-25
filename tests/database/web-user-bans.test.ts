import { afterAll, describe, expect, it, vi } from 'vitest'
import { type UserBanStatus } from '@/schemas/userBan'
import { userBansRouter } from '@/server/api/routers/userBans'
import { PERMISSIONS } from '@/utils/permission-system'
import { AuditAction, NotificationEventType, Role } from '@orm/client'
import { createVoteFixtures } from './vote.fixtures'

const fixtures = createVoteFixtures('web-user-bans')
const { db } = fixtures

afterAll(fixtures.cleanup)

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

function auditCount(banId: string, action: AuditAction) {
  return db.auditLog.count({ where: { entityId: banId, action } })
}

/** Runs the action, with something else happening after its first checks and before its transaction. */
async function interrupt<T>(interruption: () => Promise<unknown>, action: () => Promise<T>) {
  const runTransaction = db.$transaction.bind(db)
  const transaction = vi
    .spyOn(db, '$transaction')
    .mockImplementationOnce(async (operation, options) => {
      await interruption()
      return runTransaction(operation, options)
    })
  try {
    return await action()
  } finally {
    transaction.mockRestore()
  }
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
    expect(await auditCount(ban.id, AuditAction.BAN)).toBe(1)

    const lifted = await caller.lift({ id: ban.id, notes: 'Appeal accepted' })

    expect(lifted).toMatchObject({
      isActive: false,
      unbannedBy: { id: staff.id },
      notes: 'Unban notes: Appeal accepted',
    })
    expect(await nullifiedVoteCount(target.id)).toBe(0)
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)
    expect(await auditCount(ban.id, AuditAction.UNBAN)).toBe(1)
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

    await expect(
      interrupt(
        () => db.user.update({ where: { id: target.id }, data: { role: Role.MODERATOR } }),
        () => caller.create({ userId: target.id, reason: 'spam' }),
      ),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'You cannot ban a user with equal or higher role than yours',
    })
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
    const author = await fixtures.createUser()
    await fixtures.castHandheldVotes(target.id, author.id, [{ value: true }])
    const active = await moderator.caller.create({
      userId: target.id,
      reason: 'first',
      nullifyVotes: true,
    })

    expect(await admin.caller.delete({ id: active.id })).toMatchObject({
      isActive: false,
      unbannedById: admin.staff.id,
      notes: expect.stringContaining(`Archived by ${admin.staff.id}`),
    })
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)
    expect(await nullifiedVoteCount(target.id)).toBe(0)
    expect(await auditCount(active.id, AuditAction.ARCHIVE)).toBe(1)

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

  it('refuses to lift a ban that another moderator lifted in the meantime', async () => {
    const [first, second] = await Promise.all([staffCaller(), staffCaller()])
    const target = await fixtures.createUser()
    const author = await fixtures.createUser()
    await fixtures.castHandheldVotes(target.id, author.id, [{ value: true }])
    const ban = await first.caller.create({ userId: target.id, reason: 'spam', nullifyVotes: true })

    await expect(
      interrupt(
        () => first.caller.lift({ id: ban.id }),
        () => second.caller.lift({ id: ban.id }),
      ),
    ).rejects.toThrow('Ban is already inactive')

    expect(await nullifiedVoteCount(target.id)).toBe(0)
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)
    expect(await auditCount(ban.id, AuditAction.UNBAN)).toBe(1)
  })

  it('archives a ban that a moderator lifted in the meantime without a second unban event', async () => {
    const moderator = await staffCaller()
    const admin = await staffCaller(Role.ADMIN)
    const target = await fixtures.createUser()
    const ban = await moderator.caller.create({ userId: target.id, reason: 'spam' })

    await interrupt(
      () => moderator.caller.lift({ id: ban.id }),
      () => admin.caller.delete({ id: ban.id }),
    )

    expect(await db.userBan.findUniqueOrThrow({ where: { id: ban.id } })).toMatchObject({
      isActive: false,
      unbannedById: moderator.staff.id,
      notes: expect.stringContaining(`Archived by ${admin.staff.id}`),
    })
    expect(await eventCount(NotificationEventType.USER_UNBANNED, target.id)).toBe(1)
  })

  it('keeps votes void while an earlier ban that voided them is not lifted', async () => {
    const { caller } = await staffCaller()
    const target = await fixtures.createUser()
    const author = await fixtures.createUser()
    await fixtures.castHandheldVotes(target.id, author.id, [{ value: true }])
    const expired = await caller.create({ userId: target.id, reason: 'first', nullifyVotes: true })
    await db.userBan.update({
      where: { id: expired.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    const second = await caller.create({ userId: target.id, reason: 'second', nullifyVotes: true })

    await caller.lift({ id: second.id })
    expect(await nullifiedVoteCount(target.id)).toBe(1)

    await caller.lift({ id: expired.id })
    expect(await nullifiedVoteCount(target.id)).toBe(0)
  })

  it('filters the list by what is true of a ban right now', async () => {
    const { caller } = await staffCaller()
    const reason = `${fixtures.prefix} status`
    const banned = async (expiresAt: Date | null, isActive = true) => {
      const target = await fixtures.createUser()
      const ban = await db.userBan.create({
        data: { userId: target.id, reason, expiresAt, isActive },
        select: { id: true },
      })
      return ban.id
    }
    const DAY = 86_400_000
    const permanent = await banned(null)
    const temporary = await banned(new Date(Date.now() + DAY))
    const expired = await banned(new Date(Date.now() - DAY))
    const lifted = await banned(null, false)

    const idsWith = async (status: UserBanStatus) => {
      const result = await caller.get({ search: reason, status })
      return new Set(result.bans.map((ban) => ban.id))
    }

    expect(await idsWith('active')).toEqual(new Set([permanent, temporary]))
    expect(await idsWith('permanent')).toEqual(new Set([permanent]))
    expect(await idsWith('temporary')).toEqual(new Set([temporary]))
    expect(await idsWith('expired')).toEqual(new Set([expired]))
    expect(await idsWith('lifted')).toEqual(new Set([lifted]))
  })
})
