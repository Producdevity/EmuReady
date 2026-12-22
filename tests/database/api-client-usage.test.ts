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
const PROBE = '/usage-test/probe.get'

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
  return db.apiClientDailyCount.deleteMany({
    where: {
      OR: [
        { client: { in: [CLIENT, OTHER_CLIENT, 'UsageTestOld'] } },
        { endpoint: { startsWith: '/usage-test/' } },
      ],
    },
  })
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

    const clients = await caller.clients({})
    expect(clients.items.filter((usage) => [CLIENT, OTHER_CLIENT].includes(usage.client))).toEqual([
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

    await expect(caller.clients({})).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.endpoints({ client: CLIENT })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.versions({ client: CLIENT, endpoint: GAMES })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(caller.usedEndpoints({})).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.endpointClients({ endpoint: GAMES })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it.each([
    [30, 29, 30],
    [90, 89, 90],
    [365, 364, 365],
  ] as const)(
    'counts a %i day period from today and the days before it',
    async (period, lastDayIn, firstDayOut) => {
      await repository.addCalls([
        count(today, PROBE, 1),
        count(daysAgo(lastDayIn), PROBE, 10),
        count(daysAgo(firstDayOut), PROBE, 100),
      ])
      const caller = await callerAs(Role.ADMIN)
      const expected = { calls: 11, lastCalledOn: today }

      const clients = await caller.clients({ period, limit: 1000 })
      expect(clients.items.find((usage) => usage.client === CLIENT)).toMatchObject(expected)
      await expect(caller.endpoints({ client: CLIENT, period })).resolves.toEqual([
        { endpoint: PROBE, ...expected },
      ])
      await expect(caller.versions({ client: CLIENT, endpoint: PROBE, period })).resolves.toEqual([
        { version: '1.0', ...expected },
      ])
      await expect(caller.usedEndpoints({ period, search: PROBE })).resolves.toEqual({
        items: [{ endpoint: PROBE, ...expected }],
        total: 1,
      })
      await expect(caller.endpointClients({ endpoint: PROBE, period })).resolves.toEqual({
        items: [{ client: CLIENT, ...expected }],
        total: 1,
      })
    },
  )

  it('lists the apps and versions behind each endpoint', async () => {
    await repository.addCalls([
      count(today, PROBE, 4, { version: '2.0' }),
      count(yesterday, PROBE, 3, { version: '1.0' }),
      count(today, PROBE, 6, { client: OTHER_CLIENT, version: '' }),
      count(today, `${PROBE}/other`, 1),
      count(daysAgo(40), PROBE, 500, { client: 'UsageTestOld' }),
    ])
    const caller = await callerAs(Role.ADMIN)

    await expect(caller.usedEndpoints({ search: PROBE })).resolves.toEqual({
      items: [
        { endpoint: PROBE, calls: 13, lastCalledOn: today },
        { endpoint: `${PROBE}/other`, calls: 1, lastCalledOn: today },
      ],
      total: 2,
    })
    await expect(caller.endpointClients({ endpoint: PROBE })).resolves.toEqual({
      items: [
        { client: CLIENT, calls: 7, lastCalledOn: today },
        { client: OTHER_CLIENT, calls: 6, lastCalledOn: today },
      ],
      total: 2,
    })
    await expect(caller.versions({ client: CLIENT, endpoint: PROBE })).resolves.toEqual([
      { version: '2.0', calls: 4, lastCalledOn: today },
      { version: '1.0', calls: 3, lastCalledOn: yesterday },
    ])
    await expect(caller.endpointClients({ endpoint: PROBE, period: 90 })).resolves.toMatchObject({
      total: 3,
    })
  })

  it('searches endpoints by part of the name, ignoring case and treating % and _ literally', async () => {
    await repository.addCalls([
      count(today, '/usage-test/Games.Get', 1),
      count(today, '/usage-test/listings.get', 1),
      count(today, '/usage-test/100%_done', 1),
    ])
    const caller = await callerAs(Role.ADMIN)
    const names = async (search: string) =>
      (await caller.usedEndpoints({ search })).items.map((usage) => usage.endpoint)

    await expect(names('/usage-test/games')).resolves.toEqual(['/usage-test/Games.Get'])
    await expect(names('GET')).resolves.toEqual(
      expect.arrayContaining(['/usage-test/Games.Get', '/usage-test/listings.get']),
    )
    await expect(names('0%_')).resolves.toEqual(['/usage-test/100%_done'])
    await expect(names('/usage-test/%')).resolves.toEqual([])
    await expect(names('/usage-test/zzz')).resolves.toEqual([])
  })

  it('cuts a list off at the limit and reports the full total', async () => {
    const endpoints = Array.from({ length: 5 }, (_, index) => `${PROBE}/${index}`)
    await repository.addCalls(endpoints.map((endpoint) => count(today, endpoint, 2)))
    const caller = await callerAs(Role.ADMIN)

    const page = await caller.usedEndpoints({ search: PROBE, limit: 2 })
    expect(page.items).toHaveLength(2)
    expect(page.total).toBe(5)
    await expect(caller.endpointClients({ endpoint: endpoints[0], limit: 1 })).resolves.toEqual({
      items: [{ client: CLIENT, calls: 2, lastCalledOn: today }],
      total: 1,
    })
  })

  it('keeps tied rows in one order, so a longer list only adds rows', async () => {
    const endpoints = Array.from({ length: 7 }, (_, index) => `${PROBE}/tie-${index}`)
    await repository.addCalls(endpoints.map((endpoint) => count(today, endpoint, 3)))
    const caller = await callerAs(Role.ADMIN)

    const all = (await caller.usedEndpoints({ search: PROBE, limit: 1000 })).items
    expect(all.map((usage) => usage.endpoint)).toEqual(endpoints.toSorted())
    for (const limit of [1, 3, 5, 7]) {
      const page = await caller.usedEndpoints({ search: PROBE, limit })
      expect(page.items).toEqual(all.slice(0, limit))
      expect(new Set(page.items.map((usage) => usage.endpoint)).size).toBe(limit)
    }
  })

  it('keeps tied apps in one order too', async () => {
    const clients = Array.from({ length: 4 }, (_, index) => `UsageTestTie${index}`)
    await repository.addCalls(clients.map((client) => count(today, PROBE, 3, { client })))
    const caller = await callerAs(Role.ADMIN)

    const page = await caller.endpointClients({ endpoint: PROBE, limit: 3 })
    expect(page.items.map((usage) => usage.client)).toEqual(clients.slice(0, 3))
    expect(page.total).toBe(4)
  })
})
