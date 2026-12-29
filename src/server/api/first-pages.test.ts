import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getFirstGame,
  getFirstGames,
  getFirstHandheldReport,
  getFirstPcReport,
  getFirstReports,
} from './first-pages'

const request = vi.hoisted(() => ({ headers: new Headers() }))
const games = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const reports = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const facets = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const answer = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const handheldReport = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const pcReport = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const ratings = vi.hoisted(() => vi.fn<(input: unknown) => Promise<unknown>>())
const createCaller = vi.hoisted(() => vi.fn())
const logError = vi.hoisted(() => vi.fn())

vi.mock('next/headers', () => ({ headers: async () => request.headers }))
vi.mock('@/lib/logger', () => ({ logger: { error: logError } }))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/api/root', () => ({ appRouter: { createCaller } }))

const GAME_ID = '00000000-0000-4000-a000-000000000001'
const REPORT_ID = '00000000-0000-4000-a000-000000000002'
const DEVICE_ID = '00000000-0000-4000-a000-000000000003'
const token = btoa(JSON.stringify({ sid: 'session', exp: 9_999_999_999 }))

beforeEach(() => {
  request.headers = new Headers({ 'sec-fetch-mode': 'navigate', cookie: '__client_uat=0' })
  games.mockReset().mockResolvedValue({ games: [] })
  reports.mockReset().mockResolvedValue({ reports: [] })
  facets.mockReset().mockResolvedValue({ handheld: { total: 2 }, pc: { total: 1 } })
  answer.mockReset().mockResolvedValue({ mostCommon: null })
  handheldReport.mockReset().mockResolvedValue({ gameId: GAME_ID, device: { id: DEVICE_ID } })
  pcReport.mockReset().mockResolvedValue({ id: REPORT_ID })
  ratings.mockReset().mockResolvedValue([])
  createCaller.mockReturnValue({
    games: { byId: async () => ({ id: GAME_ID }) },
    gameReports: { facets, answer },
    listings: { byId: handheldReport },
    pcListings: { byId: pcReport },
    reportRatings: { counts: ratings },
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

describe('the first answers of a game', () => {
  it('asks for the reports and the answer on the device in the address', async () => {
    const page = await getFirstGame(GAME_ID, Promise.resolve({ deviceIds: DEVICE_ID }))

    expect(page?.input.filters).toMatchObject({ type: 'handheld', gameId: GAME_ID })
    expect(reports).toHaveBeenCalledWith(page?.input)
    expect(answer).toHaveBeenCalledWith({ gameId: GAME_ID, type: 'handheld', deviceId: DEVICE_ID })
  })

  it('opens with the PC Reports of a game that has no Handheld Reports', async () => {
    facets.mockResolvedValue({ handheld: { total: 0 }, pc: { total: 1 } })
    const page = await getFirstGame(GAME_ID, Promise.resolve({}))

    expect(page?.input.filters.type).toBe('pc')
    expect(page?.answer?.input.type).toBe('pc')
  })

  it('has no answer for a game without reports', async () => {
    facets.mockResolvedValue({ handheld: { total: 0 }, pc: { total: 0 } })

    expect((await getFirstGame(GAME_ID, Promise.resolve({})))?.answer).toBeNull()
    expect(answer).not.toHaveBeenCalled()
  })
})

describe('the first answer of a report', () => {
  it('comes with the ratings of the game on the device', async () => {
    expect(await getFirstHandheldReport(REPORT_ID)).toMatchObject({ input: { id: REPORT_ID } })
    expect(ratings).toHaveBeenCalledWith({ gameId: GAME_ID, deviceId: DEVICE_ID })
  })

  it('is left to the browser when a visitor may not see the report', async () => {
    pcReport.mockRejectedValue(new Error('Not found'))

    expect(await getFirstPcReport(REPORT_ID)).toBeNull()
  })
})
