import { randomUUID } from 'node:crypto'
import { subDays } from 'date-fns'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { payMonthlyBonus } from '@/features/trust/monthly-bonus/server/monthly-bonus.service'
import { TrustService } from '@/lib/trust/service'
import { createPrismaClient } from '@/server/prisma-client'
import { TrustAction } from '@orm/client'

const getUserList = vi.hoisted(() => vi.fn())
vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: async () => ({ users: { getUserList } }),
}))

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

const db = createPrismaClient()
const prefix = `monthly-bonus-${randomUUID()}`

function createUser(name: string, createdAt = subDays(new Date(), 90)) {
  const id = `${prefix}-${name}-${randomUUID()}`
  return db.user.create({
    data: { clerkId: id, email: `${id}@example.invalid`, createdAt },
    select: { id: true, clerkId: true },
  })
}

async function scoreOf(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { trustScore: true },
  })
  return user.trustScore
}

function reportActive(...clerkIds: string[]) {
  getUserList.mockResolvedValue({ data: clerkIds.map((id) => ({ id })) })
}

beforeEach(() => {
  getUserList.mockReset()
})

afterAll(async () => {
  await db.user.deleteMany({ where: { clerkId: { startsWith: prefix } } })
  await db.$disconnect()
})

describe('monthly active bonus', () => {
  it('pays a user who used their account in the last 30 days', async () => {
    const active = await createUser('active')
    reportActive(active.clerkId)

    await expect(payMonthlyBonus(db)).resolves.toEqual({ processedUsers: 1, errors: [] })

    expect(await scoreOf(active.id)).toBe(10)
    const { last_active_at_since: since } = getUserList.mock.calls[0]?.[0] ?? {}
    expect(Math.round((Date.now() - since) / 86_400_000)).toBe(30)
  })

  it('does not pay a user who only received votes from others', async () => {
    const inactive = await createUser('inactive')
    await new TrustService(db).logAction({
      userId: inactive.id,
      action: TrustAction.LISTING_RECEIVED_UPVOTE,
    })
    const scoreFromVotes = await scoreOf(inactive.id)
    reportActive()

    await expect(payMonthlyBonus(db)).resolves.toEqual({ processedUsers: 0, errors: [] })

    expect(await scoreOf(inactive.id)).toBe(scoreFromVotes)
  })

  it('pays once a month', async () => {
    const active = await createUser('twice')
    reportActive(active.clerkId)

    await payMonthlyBonus(db)
    await expect(payMonthlyBonus(db)).resolves.toEqual({ processedUsers: 0, errors: [] })

    expect(await scoreOf(active.id)).toBe(10)
  })

  it('pays each person once when two runs overlap', async () => {
    const users = await Promise.all(['a', 'b', 'c', 'd', 'e'].map((name) => createUser(name)))
    reportActive(...users.map((user) => user.clerkId))

    const results = await Promise.all([payMonthlyBonus(db), payMonthlyBonus(db)])

    expect(results.flatMap((result) => result.errors)).toEqual([])
    expect(results[0].processedUsers + results[1].processedUsers).toBe(users.length)
    expect(await Promise.all(users.map((user) => scoreOf(user.id)))).toEqual([10, 10, 10, 10, 10])
  })

  it('skips accounts younger than 30 days', async () => {
    const newcomer = await createUser('newcomer', subDays(new Date(), 10))
    reportActive(newcomer.clerkId)

    await expect(payMonthlyBonus(db)).resolves.toEqual({ processedUsers: 0, errors: [] })

    expect(await scoreOf(newcomer.id)).toBe(0)
  })

  it('reads every page of active users', async () => {
    const last = await createUser('last-page')
    const fullPage = Array.from({ length: 500 }, (_, index) => ({ id: `${prefix}-other-${index}` }))
    getUserList
      .mockResolvedValueOnce({ data: fullPage })
      .mockResolvedValueOnce({ data: [{ id: last.clerkId }] })

    await expect(payMonthlyBonus(db)).resolves.toEqual({ processedUsers: 1, errors: [] })

    expect(getUserList.mock.calls.map(([params]) => params.offset)).toEqual([0, 500])
    expect(await scoreOf(last.id)).toBe(10)
  })
})
