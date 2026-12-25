import { subDays, subHours } from 'date-fns'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiKeysRouter } from '@/server/api/routers/apiKeys'
import { ApiKeyUsageRepository } from '@/server/repositories/api-keys.repository'
import { createApiAccessService } from '@/server/services/api-access.service'
import { ApiUsagePeriod, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'
import type * as apiKeySecurity from '@/lib/security/apiKey'

const security = vi.hoisted(() => ({ generateApiKey: vi.fn() }))

vi.mock('@/lib/security/apiKey', async (importOriginal) => ({
  ...(await importOriginal<typeof apiKeySecurity>()),
  generateApiKey: security.generateApiKey,
}))

const { generateApiKey } = await vi.importActual<typeof apiKeySecurity>('@/lib/security/apiKey')
const fixtures = createRepositoryFixtures('api-keys')
const { db } = fixtures

beforeEach(() => {
  security.generateApiKey.mockImplementation(generateApiKey)
})

afterAll(fixtures.cleanup)

async function callerAs(role: Role) {
  const user = await fixtures.createUser({ role })
  const caller = apiKeysRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        permissions: [],
        showNsfw: false,
      },
    },
  })
  return { user, caller }
}

async function createKey(userId: string, isSystemKey = false) {
  const generated = generateApiKey()
  return db.apiKey.create({
    data: {
      userId,
      name: 'Build server',
      prefix: generated.prefix,
      secretHash: generated.hash,
      salt: generated.salt,
      monthlyQuota: 7,
      isSystemKey,
    },
  })
}

function addWindows(apiKeyId: string, period: ApiUsagePeriod, starts: Date[]) {
  return db.apiKeyUsage.createMany({
    data: starts.map((windowStart) => ({ apiKeyId, period, windowStart, requestCount: 1 })),
  })
}

function keysOf(userId: string) {
  return db.apiKey.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })
}

describe('API keys', () => {
  it('replaces a rotated key with one that keeps its name and quota', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)

    const rotated = await caller.rotate({ id: key.id })

    expect(rotated.plaintext).toContain(rotated.apiKey.prefix)
    expect(rotated.apiKey).toMatchObject({ name: 'Build server', monthlyQuota: 7, revokedAt: null })
    expect(rotated.apiKey).not.toHaveProperty('secretHash')
    const [previous, replacement] = await keysOf(user.id)
    expect(previous.revokedAt).not.toBeNull()
    expect(replacement.id).toBe(rotated.apiKey.id)
  })

  it('refuses to rotate a key that was already revoked', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const { caller: admin } = await callerAs(Role.ADMIN)
    const key = await createKey(user.id)
    await admin.adminRevoke({ id: key.id })

    await expect(caller.rotate({ id: key.id })).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(admin.adminRotate({ id: key.id })).rejects.toMatchObject({ code: 'CONFLICT' })

    expect(await keysOf(user.id)).toEqual([
      expect.objectContaining({ id: key.id, revokedAt: expect.any(Date) }),
    ])
  })

  it('gives the replacement the quota the key had when it was rotated', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)
    await db.apiKey.update({ where: { id: key.id }, data: { monthlyQuota: 42 } })

    const rotated = await caller.rotate({ id: key.id })

    expect(rotated.apiKey.monthlyQuota).toBe(42)
  })

  it('reports a deleted key as not found when it is rotated', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)
    await db.apiKey.delete({ where: { id: key.id } })

    await expect(caller.rotate({ id: key.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('revokes the old key and returns a working one when an active key is rotated', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)

    const rotated = await caller.rotate({ id: key.id })

    const service = createApiAccessService(db)
    expect(await service.authorize(rotated.plaintext)).toMatchObject({ id: rotated.apiKey.id })
    expect((await keysOf(user.id))[0]).toMatchObject({ id: key.id, revokedAt: expect.any(Date) })
  })

  it('keeps the old key working when the replacement cannot be stored', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)
    security.generateApiKey.mockReturnValue({ ...generateApiKey(), prefix: key.prefix })

    await expect(caller.rotate({ id: key.id })).rejects.toMatchObject({ code: 'CONFLICT' })

    expect(await keysOf(user.id)).toEqual([
      expect.objectContaining({ id: key.id, revokedAt: null }),
    ])
  })

  it('refuses a developer another user’s key, and lets an admin revoke it', async () => {
    const { user } = await callerAs(Role.DEVELOPER)
    const { caller: stranger } = await callerAs(Role.DEVELOPER)
    const { caller: admin } = await callerAs(Role.ADMIN)
    const key = await createKey(user.id)

    await expect(stranger.rotate({ id: key.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(stranger.revoke({ id: key.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(stranger.usage({ id: key.id, period: 'WEEK' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(await keysOf(user.id)).toEqual([expect.objectContaining({ revokedAt: null })])

    await expect(admin.adminRevoke({ id: key.id })).resolves.toEqual({ success: true })
    expect((await keysOf(user.id))[0].revokedAt).not.toBeNull()
  })

  it('lists only system keys or only the others', async () => {
    const { user, caller: admin } = await callerAs(Role.ADMIN)
    const system = await createKey(user.id, true)
    const other = await createKey(user.id)

    const ids = async (isSystemKey?: boolean) =>
      (await admin.adminList({ userId: user.id, isSystemKey })).keys.map((key) => key.id).sort()

    expect(await ids(true)).toEqual([system.id])
    expect(await ids(false)).toEqual([other.id])
    expect(await ids()).toEqual([system.id, other.id].sort())
  })

  it('leaves system keys to super admins', async () => {
    const { user, caller: admin } = await callerAs(Role.ADMIN)
    const { caller: superAdmin } = await callerAs(Role.SUPER_ADMIN)
    const key = await createKey(user.id, true)

    await expect(admin.rotate({ id: key.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(admin.adminRevoke({ id: key.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(admin.adminCreate({ userId: user.id, isSystemKey: true })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      admin.adminUpdateQuota({ id: key.id, expiresAt: '2030-01-01T00:00:00Z' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await keysOf(user.id)).toEqual([
      expect.objectContaining({ revokedAt: null, expiresAt: null }),
    ])

    await expect(superAdmin.adminRotate({ id: key.id })).resolves.toMatchObject({
      apiKey: { isSystemKey: true },
    })
  })

  it('changes only the limits that are given and keeps the expiry until it is cleared', async () => {
    const { user, caller: admin } = await callerAs(Role.ADMIN)
    const key = await createKey(user.id)
    const expiresAt = '2030-01-01T00:00:00.000Z'

    await admin.adminUpdateQuota({ id: key.id, expiresAt })
    expect(await admin.adminUpdateQuota({ id: key.id, weeklyQuota: 3 })).toMatchObject({
      monthlyQuota: 7,
      weeklyQuota: 3,
      expiresAt: new Date(expiresAt),
    })
    expect(
      await admin.adminUpdateQuota({ id: key.id, monthlyQuota: null, expiresAt: null }),
    ).toMatchObject({ monthlyQuota: 0, weeklyQuota: 3, expiresAt: null })
  })

  it('keeps every usage window when a short series is read', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)
    await addWindows(
      key.id,
      ApiUsagePeriod.MINUTE,
      [1, 2, 3].map((minute) => new Date(Date.UTC(2026, 0, 1, 0, minute))),
    )

    expect(await caller.usage({ id: key.id, period: 'MINUTE', limit: 1 })).toHaveLength(1)
    expect(await db.apiKeyUsage.count({ where: { apiKeyId: key.id } })).toBe(3)
  })

  it('deletes only minutes of more than a week ago, so limits, totals and charts stay', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const key = await createKey(user.id)
    const now = new Date()
    const yesterday = subHours(now, 23)
    const sixDaysAgo = subDays(now, 6)
    const longAgo = [subDays(now, 8), subDays(now, 400)]
    await addWindows(key.id, ApiUsagePeriod.MINUTE, [now, yesterday, sixDaysAgo, ...longAgo])
    await addWindows(key.id, ApiUsagePeriod.WEEK, longAgo)
    await addWindows(key.id, ApiUsagePeriod.MONTH, longAgo)
    const totalBefore = await caller.myStats()

    await new ApiKeyUsageRepository(db).deleteExpiredMinutes(now)

    const startsOf = async (period: ApiUsagePeriod) =>
      (await caller.usage({ id: key.id, period })).map((window) => window.windowStart)
    expect(await startsOf(ApiUsagePeriod.MINUTE)).toEqual([now, yesterday, sixDaysAgo])
    expect(await startsOf(ApiUsagePeriod.WEEK)).toEqual(longAgo)
    expect(await startsOf(ApiUsagePeriod.MONTH)).toEqual(longAgo)
    expect(totalBefore.recentRequests).toBe(2)
    expect(await caller.myStats()).toEqual(totalBefore)
  })

  it('lists every system key, including one older than a full page of other keys', async () => {
    const { user, caller } = await callerAs(Role.SUPER_ADMIN)
    const systemKey = await createKey(user.id, true)
    for (let index = 0; index < 20; index++) await createKey(user.id)

    const listed = (await caller.adminSystemKeys()).filter((key) => key.user.id === user.id)

    expect(listed.map((key) => key.id)).toEqual([systemKey.id])
  })

  it('searches working keys by the name of the key and of its user', async () => {
    const { user, caller } = await callerAs(Role.DEVELOPER)
    const { caller: admin } = await callerAs(Role.ADMIN)
    const bot = await createKey(user.id)
    await db.apiKey.update({ where: { id: bot.id }, data: { name: 'Discord bot' } })
    const other = await createKey(user.id)
    const expired = await createKey(user.id)
    await db.apiKey.update({
      where: { id: expired.id },
      data: { name: 'Discord bot', expiresAt: new Date('2020-01-01') },
    })

    const mine = await caller.listMine({ search: 'discord' })
    expect(mine.keys.map((key) => key.id)).toEqual([bot.id])

    const ofUser = await admin.adminList({ search: user.name ?? user.email })
    expect(ofUser.keys.map((key) => key.id)).toEqual(expect.arrayContaining([bot.id, other.id]))
    expect(ofUser.keys.map((key) => key.id)).not.toContain(expired.id)
  })

  it('reports a missing key', async () => {
    const { caller } = await callerAs(Role.ADMIN)

    await expect(caller.adminRotate({ id: crypto.randomUUID() })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
