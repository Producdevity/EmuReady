import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getGameDetails,
  getGameImages,
  getGameScreenshots,
  RawgError,
  searchGameImages,
  searchGames,
} from './rawg'
import type { RawgGame, RawgGameDetails, RawgScreenshot } from '@/types/rawg'

type Query = Record<string, string>

interface RecordedRequest {
  path: string
  query: Query
  headers: Record<string, string>
}

type FakeRoute = (query: Query) => { status: number; body: unknown }

// The fake stands in for the RAWG HTTP API; axios is the boundary.
const routes = new Map<string, FakeRoute>()
const requests: RecordedRequest[] = []

function ok(body: unknown) {
  return { status: 200, body }
}

function game(id: number, name: string): RawgGame {
  return {
    id,
    name,
    slug: name.toLowerCase().replaceAll(' ', '-'),
    background_image: null,
    released: null,
    rating: 4,
    ratings_count: 10,
    description_raw: null,
    genres: [],
    platforms: [],
  }
}

function gamesPage(games: RawgGame[]) {
  return { count: games.length, next: null, previous: null, results: games }
}

function details(id: number, backgroundImage: string | null): RawgGameDetails {
  return {
    ...game(id, `Game ${id}`),
    background_image: backgroundImage,
    description: '',
    website: '',
    metacritic: null,
    stores: [],
  }
}

function screenshot(id: number, image: string): RawgScreenshot {
  return { id, image, width: 1920, height: 1080 }
}

function screenshotsPage(screenshots: RawgScreenshot[]) {
  return { count: screenshots.length, next: null, previous: null, results: screenshots }
}

function fakeResponse(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response: AxiosResponse = {
    status,
    statusText: status === 200 ? 'OK' : 'Not Found',
    data,
    headers: {},
    config,
  }
  return response
}

function toStrings(values: unknown): Record<string, string> {
  if (typeof values !== 'object' || values === null) return {}
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)]))
}

function serve(path: string, route: FakeRoute) {
  routes.set(path, route)
}

beforeEach(() => {
  vi.stubEnv('RAWG_API_KEY', 'test-api-key')
  routes.clear()
  requests.length = 0
  vi.spyOn(axios, 'get').mockImplementation(async (url, config) => {
    const path = new URL(String(url)).pathname.replace('/api', '')
    const query = toStrings(config?.params)
    const headers = toStrings(config?.headers)
    requests.push({ path, query, headers })
    const requestConfig: InternalAxiosRequestConfig = { ...config, headers: new AxiosHeaders() }
    const route = routes.get(path)
    const result = route ? route(query) : { status: 404, body: { detail: 'Not found.' } }
    const response = fakeResponse(requestConfig, result.status, result.body)
    if (result.status >= 400) {
      throw new AxiosError('Request failed', String(result.status), requestConfig, null, response)
    }
    return response
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('searching games', () => {
  it('returns the RAWG results with the exact match first', async () => {
    serve('/games', () =>
      ok(
        gamesPage([
          game(1, 'Super Mario World: Super Mario Advance 2'),
          game(2, 'Super Mario Maker 2'),
          game(3, 'Super Mario Bros. 2'),
        ]),
      ),
    )

    const result = await searchGames('Super Mario Maker 2')

    expect(result.results.map((entry) => entry.id)).toEqual([2, 1, 3])
  })

  it('returns the count and results without the pagination URLs that carry the API key', async () => {
    serve('/games', () =>
      ok({
        count: 1,
        next: 'https://api.rawg.io/api/games?key=test-api-key&page=2',
        previous: 'https://api.rawg.io/api/games?key=test-api-key&page=1',
        results: [game(1, 'Zelda')],
      }),
    )

    const result = await searchGames('zelda')

    expect(result).toEqual({ count: 1, results: [game(1, 'Zelda')] })
    expect(JSON.stringify(result)).not.toContain('test-api-key')
  })

  it('keeps the RAWG order between games that match equally well', async () => {
    serve('/games', () =>
      ok(gamesPage([game(1, 'Zelda A'), game(2, 'Zelda B'), game(3, 'Zelda C')])),
    )

    const result = await searchGames('zelda')

    expect(result.results.map((entry) => entry.id)).toEqual([1, 2, 3])
  })

  it('pages the re-ranked results and returns an empty page past the end', async () => {
    const games = [1, 2, 3, 4, 5].map((id) => game(id, `Quest ${id}`))
    serve('/games', () => ok(gamesPage(games)))

    const second = await searchGames('quest', 2, 2)
    const beyond = await searchGames('quest', 4, 2)

    expect(second.results.map((entry) => entry.id)).toEqual([3, 4])
    expect(beyond.results).toEqual([])
  })

  it('asks RAWG for one larger page with the trimmed query, the API key and a user agent', async () => {
    serve('/games', () => ok(gamesPage([])))

    await searchGames('  zelda  ', 3, 5)
    await searchGames('zelda', 1, 10)

    expect(requests).toEqual([
      {
        path: '/games',
        query: { key: 'test-api-key', search: 'zelda', page: '1', page_size: '20' },
        headers: { 'User-Agent': 'EmuReady/1.0' },
      },
      expect.objectContaining({ query: expect.objectContaining({ page_size: '30' }) }),
    ])
  })

  it('rejects a blank query without calling RAWG', async () => {
    await expect(searchGames('')).rejects.toThrow('Search query cannot be empty')
    await expect(searchGames('   ')).rejects.toThrow('Search query cannot be empty')

    expect(requests).toEqual([])
  })

  it('turns a RAWG error response into a RawgError with the status and endpoint', async () => {
    serve('/games', () => ({ status: 404, body: { detail: 'Not found.' } }))

    const failure = await searchGames('nonexistent').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RawgError)
    expect(failure).toMatchObject({
      statusCode: 404,
      endpoint: '/games',
      message: expect.stringContaining('Not found.'),
    })
  })

  it('turns a network failure into a RawgError without a status', async () => {
    vi.spyOn(axios, 'get').mockRejectedValue(new Error('socket hang up'))

    const failure = await searchGames('zelda').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RawgError)
    expect(failure).toMatchObject({
      statusCode: undefined,
      endpoint: '/games',
      message: expect.stringContaining('socket hang up'),
    })
  })

  it('reports a missing API key as a RawgError and sends nothing', async () => {
    vi.stubEnv('RAWG_API_KEY', '')

    const failure = await searchGames('zelda').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RawgError)
    expect(failure).toMatchObject({ message: expect.stringContaining('RAWG_API_KEY') })
    expect(requests).toEqual([])
  })
})

describe('game details and screenshots', () => {
  it('returns the details of a game', async () => {
    serve('/games/7', () => ok(details(7, 'https://media.rawg.io/media/games/7.jpg')))

    const result = await getGameDetails(7)

    expect(result).toMatchObject({
      id: 7,
      background_image: 'https://media.rawg.io/media/games/7.jpg',
    })
  })

  it('reports an unknown game as a RawgError with the endpoint', async () => {
    await expect(getGameDetails(404)).rejects.toMatchObject({
      name: 'RawgError',
      statusCode: 404,
      endpoint: '/games/404',
    })
  })

  it('returns the screenshots of a game and asks for the requested page', async () => {
    serve('/games/7/screenshots', () =>
      ok(screenshotsPage([screenshot(1, 'https://media.rawg.io/media/screenshots/a.jpg')])),
    )

    const result = await getGameScreenshots(7, 2, 5)

    expect(result.results).toHaveLength(1)
    expect(requests[0]?.query).toMatchObject({ page: '2', page_size: '5' })
  })
})

describe('game images', () => {
  it('lists the cover first, then the screenshots with their size', async () => {
    serve('/games/7', () => ok(details(7, 'https://media.rawg.io/media/games/7.jpg')))
    serve('/games/7/screenshots', () =>
      ok(
        screenshotsPage([
          screenshot(1, 'https://media.rawg.io/media/screenshots/a.jpg'),
          screenshot(2, 'https://media.rawg.io/media/screenshots/b.png'),
        ]),
      ),
    )

    const images = await getGameImages(7, 'Seven')

    expect(images).toEqual([
      {
        id: 'bg-7',
        url: 'https://media.rawg.io/media/games/7.jpg',
        type: 'background',
        source: 'rawg',
        gameId: 7,
        gameName: 'Seven',
      },
      {
        id: 'screenshot-7-0',
        url: 'https://media.rawg.io/media/screenshots/a.jpg',
        type: 'screenshot',
        source: 'rawg',
        gameId: 7,
        gameName: 'Seven',
        width: 1920,
        height: 1080,
      },
      expect.objectContaining({ id: 'screenshot-7-1', type: 'screenshot' }),
    ])
  })

  it('leaves out a missing cover and images that are not valid image links', async () => {
    serve('/games/7', () => ok(details(7, null)))
    serve('/games/7/screenshots', () =>
      ok(
        screenshotsPage([
          screenshot(1, 'ftp://media.rawg.io/media/screenshots/a.jpg'),
          screenshot(2, 'https://example.com/page'),
          screenshot(3, 'https://example.com/shot.webp'),
        ]),
      ),
    )

    const images = await getGameImages(7, 'Seven')

    expect(images.map((image) => image.id)).toEqual(['screenshot-7-2'])
  })

  it('fails with the RawgError of the request that failed', async () => {
    serve('/games/7', () => ok(details(7, 'https://media.rawg.io/media/games/7.jpg')))

    await expect(getGameImages(7, 'Seven')).rejects.toMatchObject({
      name: 'RawgError',
      statusCode: 404,
      endpoint: '/games/7/screenshots',
    })
  })
})

describe('searching game images', () => {
  function serveGameImages(id: number) {
    serve(`/games/${id}`, () => ok(details(id, `https://media.rawg.io/media/games/${id}.jpg`)))
    serve(`/games/${id}/screenshots`, () =>
      ok(screenshotsPage([screenshot(id, `https://media.rawg.io/media/screenshots/${id}.jpg`)])),
    )
  }

  it('groups the images of the best matches by game id', async () => {
    serve('/games', () => ok(gamesPage([game(1, 'Test Game 1'), game(2, 'Test Game 2')])))
    serveGameImages(1)
    serveGameImages(2)

    const result = await searchGameImages('test game')

    expect([...result.keys()].sort((a, b) => a - b)).toEqual([1, 2])
    expect(result.get(1)?.map((image) => image.type)).toEqual(['background', 'screenshot'])
    expect(result.get(2)?.[0]).toMatchObject({ gameId: 2, gameName: 'Test Game 2', source: 'rawg' })
  })

  it('only looks at the five best matches', async () => {
    const games = [1, 2, 3, 4, 5, 6, 7].map((id) => game(id, `Match ${id}`))
    serve('/games', () => ok(gamesPage(games)))
    for (const entry of games) serveGameImages(entry.id)

    const result = await searchGameImages('match')

    expect([...result.keys()].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })

  it('skips a game whose images cannot be loaded and keeps the others', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    serve('/games', () => ok(gamesPage([game(1, 'Test Game 1'), game(2, 'Test Game 2')])))
    serveGameImages(2)

    const result = await searchGameImages('test game')

    expect([...result.keys()]).toEqual([2])
  })

  it('leaves out games that have no usable images', async () => {
    serve('/games', () => ok(gamesPage([game(1, 'Test Game 1')])))
    serve('/games/1', () => ok(details(1, null)))
    serve('/games/1/screenshots', () => ok(screenshotsPage([])))

    const result = await searchGameImages('test game')

    expect(result.size).toBe(0)
  })

  it('fails with the RawgError of a failed search', async () => {
    serve('/games', () => ({ status: 404, body: null }))

    await expect(searchGameImages('test game')).rejects.toMatchObject({
      name: 'RawgError',
      statusCode: 404,
    })
  })
})

describe('RawgError', () => {
  it('carries the status code and the endpoint', () => {
    const error = new RawgError('Test error', 404, '/games')

    expect(error).toMatchObject({
      message: 'Test error',
      statusCode: 404,
      endpoint: '/games',
      name: 'RawgError',
    })
  })
})
