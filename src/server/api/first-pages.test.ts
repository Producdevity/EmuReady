import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getFirstGames, getFirstReports } from './first-pages'

const request = vi.hoisted(() => ({ headers: new Headers() }))
const games = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const reports = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const createCaller = vi.hoisted(() => vi.fn())
const logError = vi.hoisted(() => vi.fn())

vi.mock('next/headers', () => ({ headers: async () => request.headers }))
vi.mock('@/lib/logger', () => ({ logger: { error: logError } }))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/api/root', () => ({ appRouter: { createCaller } }))

const DEVICE_ID = '00000000-0000-4000-a000-000000000003'
const token = btoa(JSON.stringify({ sid: 'session', exp: 9_999_999_999 }))

beforeEach(() => {
  request.headers = new Headers({ 'sec-fetch-mode': 'navigate', cookie: '__client_uat=0' })
  games.mockReset().mockResolvedValue({ games: [] })
  reports.mockReset().mockResolvedValue({ reports: [] })
  createCaller.mockReturnValue({
    reportBrowse: { games, reports },
    performanceScales: { get: async () => [] },
  })
})

const lists = [
  { name: 'Games', query: games, load: getFirstGames },
  {
    name: 'Handheld Reports',
    query: reports,
    load: (params: Parameters<typeof getFirstGames>[0]) => getFirstReports('handheld', params),
  },
]

describe.each(lists)('the first rows of $name', ({ query, load }) => {
  it('answers what the address asks for, without a session', async () => {
    const page = await load(
      Promise.resolve({ deviceIds: DEVICE_ID, search: ' zelda ', sort: 'rating', page: '2' }),
    )

    expect(createCaller).toHaveBeenCalledWith(expect.objectContaining({ session: null }))
    expect(query).toHaveBeenCalledWith(page?.input)
    expect(page?.input).toMatchObject({
      filters: { type: 'handheld', deviceIds: [DEVICE_ID], search: 'zelda' },
      sort: 'rating',
      page: 2,
    })
  })

  it.each([
    ['a link inside the site', { 'sec-fetch-mode': 'cors' }],
    ['a client that is no browser', {}],
    [
      'a signed-in person',
      { 'sec-fetch-mode': 'navigate', cookie: `__client_uat=1; __session=a.${token}.b` },
    ],
    [
      'a session that has to be renewed',
      { 'sec-fetch-mode': 'navigate', cookie: '__client_uat=1' },
    ],
  ])('leaves the rows to the browser for %s', async (_name, headers) => {
    request.headers = new Headers(Object.entries(headers))

    expect(await load(Promise.resolve({}))).toBeNull()
    expect(query).not.toHaveBeenCalled()
  })

  it('leaves an old address with rating IDs to the browser', async () => {
    expect(await load(Promise.resolve({ performanceIds: '1,2' }))).toBeNull()
    expect(query).not.toHaveBeenCalled()
  })

  it('leaves the rows to the browser when they cannot be loaded', async () => {
    query.mockRejectedValue(new Error('No connection'))

    expect(await load(Promise.resolve({}))).toBeNull()
    expect(logError).toHaveBeenCalledOnce()
  })

  it('leaves the rows to the browser when they take too long', async () => {
    vi.useFakeTimers()
    try {
      query.mockReturnValue(new Promise(() => {}))
      const page = load(Promise.resolve({}))
      await vi.advanceTimersByTimeAsync(500)

      expect(await page).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
