import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientUsageRepository } from '@/features/api-access/client-usage/server/client-usage.repository'
import { clientUsageRouter } from '@/features/api-access/client-usage/server/client-usage.router'
import { utcDay } from '@/features/api-access/client-usage/server/utc-day'
import { ms } from '@/utils/time'
import { Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('api-client-usage')
const { db } = fixtures
const repository = new ClientUsageRepository(db)

const CLIENT = 'UsageTestApp'
const OTHER_CLIENT = 'UsageTestOther'
const GAMES = '/api/mobile/trpc/games.get'
const LISTINGS = '/api/mobile/trpc/listings.get'

const NOW = new Date('2026-12-21T12:00:00Z')
const today = utcDay(NOW)
const yesterday = daysAgo(1)

function daysAgo(days: number) {
  return utcDay(new Date(NOW.getTime() - ms.days(days)))
}

function count(
  day: string,
  endpoint: string,
  calls: number,
  { client = CLIENT, version = '1.0' } = {},
) {
  return { day, client, version, endpoint, calls }
}

async function callerAs(role: Role) {
  const user = await fixtures.createUser({ role })
  return clientUsageRouter.createCaller({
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
}

function deleteTestCounts() {
  return db.apiClientDailyCount.deleteMany({ where: { client: { in: [CLIENT, OTHER_CLIENT] } } })
}

beforeAll(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
})

beforeEach(deleteTestCounts)

afterAll(async () => {
  vi.useRealTimers()
  await deleteTestCounts()
  await fixtures.cleanup()
})

describe('API client usage', () => {
  it('adds calls to the row of the same day, client, version and endpoint', async () => {
    await repository.addCalls([count(today, GAMES, 2), count(yesterday, GAMES, 5)])
    await repository.addCalls([count(today, GAMES, 3), count(today, LISTINGS, 1)])
    await repository.addCalls([count(today, GAMES, 4, { version: '1.1' })])

    await expect(
      db.apiClientDailyCount.findMany({
        where: { client: CLIENT },
        orderBy: [{ day: 'asc' }, { endpoint: 'asc' }, { version: 'asc' }],
      }),
    ).resolves.toEqual([
      { day: new Date(yesterday), client: CLIENT, version: '1.0', endpoint: GAMES, calls: 5 },
      { day: new Date(today), client: CLIENT, version: '1.0', endpoint: GAMES, calls: 5 },
      { day: new Date(today), client: CLIENT, version: '1.1', endpoint: GAMES, calls: 4 },
      { day: new Date(today), client: CLIENT, version: '1.0', endpoint: LISTINGS, calls: 1 },
    ])
  })

  it('loses no calls when two servers write the same rows at once', async () => {
    const counts = [count(today, GAMES, 1), count(today, LISTINGS, 1)]
    await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        repository.addCalls(index % 2 === 0 ? counts : counts.toReversed()),
      ),
    )

    const rows = await db.apiClientDailyCount.findMany({ where: { client: CLIENT } })
    expect(rows.map((row) => row.calls)).toEqual([20, 20])
  })

  it('deletes only the days before the given day', async () => {
    await repository.addCalls([count('2000-01-01', GAMES, 1), count('2000-01-02', GAMES, 1)])
    await repository.deleteBefore(new Date('2000-01-02'))

    const rows = await db.apiClientDailyCount.findMany({ where: { client: CLIENT } })
    expect(rows.map((row) => utcDay(row.day))).toEqual(['2000-01-02'])
  })

  it('shows admins the totals of the last 30 days, most calls first', async () => {
    await repository.addCalls([
      count(today, GAMES, 2),
      count(daysAgo(29), LISTINGS, 3),
      count(daysAgo(30), LISTINGS, 100),
      count(yesterday, GAMES, 9, { client: OTHER_CLIENT }),
    ])
    const caller = await callerAs(Role.ADMIN)

    const clients = await caller.clients()
    expect(clients.filter((usage) => [CLIENT, OTHER_CLIENT].includes(usage.client))).toEqual([
      { client: OTHER_CLIENT, calls: 9, lastCalledOn: yesterday },
      { client: CLIENT, calls: 5, lastCalledOn: today },
    ])
    await expect(caller.endpoints({ client: CLIENT })).resolves.toEqual([
      { endpoint: LISTINGS, calls: 3, lastCalledOn: daysAgo(29) },
      { endpoint: GAMES, calls: 2, lastCalledOn: today },
    ])
  })

  it('shows admins which versions of an app call an endpoint', async () => {
    await repository.addCalls([
      count(today, GAMES, 2, { version: '2.0' }),
      count(yesterday, GAMES, 7, { version: '1.0' }),
      count(yesterday, GAMES, 1, { version: '' }),
      count(daysAgo(30), GAMES, 100, { version: '0.9' }),
      count(today, LISTINGS, 50, { version: '2.0' }),
      count(today, GAMES, 50, { client: OTHER_CLIENT }),
    ])
    const caller = await callerAs(Role.ADMIN)

    await expect(caller.versions({ client: CLIENT, endpoint: GAMES })).resolves.toEqual([
      { version: '1.0', calls: 7, lastCalledOn: yesterday },
      { version: '2.0', calls: 2, lastCalledOn: today },
      { version: '', calls: 1, lastCalledOn: yesterday },
    ])
  })

  it('refuses everyone below admin', async () => {
    const caller = await callerAs(Role.MODERATOR)

    await expect(caller.clients()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.endpoints({ client: CLIENT })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.versions({ client: CLIENT, endpoint: GAMES })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})
