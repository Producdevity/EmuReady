import axios, { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_ERROR_CODES } from '@/lib/errors'
import { IGDBPlatformCategory } from '@/types/igdb'
import {
  buildGamesSearchQuery,
  buildPlatformsSearchQuery,
  DEFAULT_ALLOWED_GAME_TYPES,
  escapeApicalypseString,
  getGameById,
  searchGames,
  searchPlatforms,
} from './igdb'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }))

describe('escapeApicalypseString', () => {
  it.each([
    ['plain text', 'Zelda', 'Zelda'],
    ['a double quote', 'say "hi"', 'say \\"hi\\"'],
    ['a backslash', 'a\\b', 'a\\\\b'],
    ['a trailing backslash', 'Zelda\\', 'Zelda\\\\'],
    ['a backslash before a quote', '\\"', '\\\\\\"'],
    ['a quote that closes the string', 'x"; limit 1; "', 'x\\"; limit 1; \\"'],
    ['an empty string', '', ''],
  ])('escapes %s', (_label, input, expected) => {
    expect(escapeApicalypseString(input)).toBe(expected)
  })

  it('leaves no unescaped quote in the output', () => {
    const escaped = escapeApicalypseString('a\\"b\\\\"c"\\')
    const withoutEscapedPairs = escaped.replaceAll('\\\\', '').replaceAll('\\"', '')

    expect(withoutEscapedPairs).not.toContain('"')
    expect(withoutEscapedPairs).not.toMatch(/\\$/)
  })
})

describe('buildGamesSearchQuery', () => {
  it('includes platform filter and allowed categories by default', () => {
    const query = buildGamesSearchQuery({
      query: 'Apollo Justice: Ace Attorney Trilogy',
      platformId: 130,
      limit: 20,
      includeAllCategories: false,
    })

    expect(query).toContain('search "Apollo Justice: Ace Attorney Trilogy";')
    expect(query).toContain('platforms = [130]')
    expect(query).toContain(`game_type = (${DEFAULT_ALLOWED_GAME_TYPES.join(',')})`)
    expect(query.trim().endsWith('limit 20;')).toBe(true)
  })

  it('looks for games on any of several platforms', () => {
    const query = buildGamesSearchQuery({
      query: 'Metroid Prime',
      platformId: [21, 5],
      limit: 20,
      includeAllCategories: false,
    })

    expect(query).toContain('platforms = (21,5)')
  })

  it('escapes double quotes in the query term', () => {
    const query = buildGamesSearchQuery({
      query: 'Ace Attorney "Collection"',
      platformId: null,
      limit: 10,
      includeAllCategories: false,
    })

    expect(query).toContain('search "Ace Attorney \\"Collection\\"";')
  })

  it('keeps a trailing backslash from closing the search string', () => {
    const query = buildGamesSearchQuery({
      query: 'Zelda\\',
      platformId: null,
      limit: 10,
      includeAllCategories: false,
    })

    expect(query.startsWith('search "Zelda\\\\"; fields ')).toBe(true)
  })

  it('omits category filter when includeAllCategories is true', () => {
    const query = buildGamesSearchQuery({
      query: 'Phoenix Wright',
      platformId: undefined,
      limit: 15,
      includeAllCategories: true,
    })

    expect(query).not.toContain('game_type =')
    expect(query).toContain('limit 15;')
  })

  it('requests explicit fields instead of wildcards', () => {
    const query = buildGamesSearchQuery({
      query: 'Zelda',
      platformId: null,
      limit: 10,
      includeAllCategories: true,
    })

    expect(query).not.toContain('*')
    for (const field of ['cover.image_id', 'artworks.width', 'platforms.name', 'themes.id']) {
      expect(query).toContain(field)
    }
  })
})

describe('buildPlatformsSearchQuery', () => {
  it('escapes quotes and backslashes in the search term', () => {
    expect(buildPlatformsSearchQuery('a"b\\')).toBe(
      'search "a\\"b\\\\"; fields id,name,abbreviation,category; limit 50;',
    )
  })

  it('adds the category filter', () => {
    expect(buildPlatformsSearchQuery('Switch', IGDBPlatformCategory.CONSOLE)).toBe(
      'search "Switch"; fields id,name,abbreviation,category; where category = 1; limit 50;',
    )
  })
})

describe('IGDB responses', () => {
  const post = vi.spyOn(axios, 'post')
  const validGame = {
    id: 1,
    name: 'Zelda',
    first_release_date: 1000,
    cover: { id: 2, image_id: 'abc', url: '//images.igdb.com/abc.jpg', width: 90, height: 128 },
    platforms: [{ id: 130, name: 'Nintendo Switch', category: 5 }],
    themes: [{ id: 42, name: 'Erotic' }],
    unrequested: 'dropped',
  }

  function igdbError(status: number) {
    const config = { headers: new AxiosHeaders() }
    const response = { status, statusText: 'Failed', data: {}, headers: {}, config }
    return new AxiosError('failed', String(status), config, null, response as AxiosResponse)
  }

  function respondWith(...results: unknown[]) {
    post.mockImplementation(async (url: string) => {
      if (url.includes('oauth2/token')) {
        return { data: { access_token: 'token', expires_in: 3600 } }
      }
      const result = results.length > 1 ? results.shift() : results[0]
      if (result instanceof Error) throw result
      return { data: result }
    })
  }

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_IGDB_CLIENT_ID', 'client')
    vi.stubEnv('IGDB_CLIENT_KEY', 'secret')
  })

  afterEach(() => {
    post.mockReset()
    vi.unstubAllEnvs()
  })

  it('returns parsed games and drops unrequested fields', async () => {
    respondWith([validGame])

    const result = await searchGames('Zelda')

    expect(result.count).toBe(1)
    expect(result.games[0]).not.toHaveProperty('unrequested')
    expect(result.games[0].cover?.image_id).toBe('abc')
  })

  it('rejects a game that is missing its name', async () => {
    respondWith([{ id: 1 }])

    await expect(searchGames('Zelda')).rejects.toMatchObject({
      kind: 'INTERNAL_SERVER_ERROR',
      message: 'IGDB returned an unexpected response',
    })
  })

  it('rejects an image whose dimensions are not numbers', async () => {
    respondWith([{ ...validGame, cover: { ...validGame.cover, width: '90' } }])

    await expect(searchGames('Zelda')).rejects.toMatchObject({
      message: 'IGDB returned an unexpected response',
    })
  })

  it('rejects a response that is not a list', async () => {
    respondWith({ message: 'Too many requests' })

    await expect(getGameById(1)).rejects.toMatchObject({
      message: 'IGDB returned an unexpected response',
    })
  })

  it('rejects malformed platforms', async () => {
    respondWith([{ id: 'x', name: 'Switch' }])

    await expect(searchPlatforms('Switch')).rejects.toMatchObject({
      message: 'IGDB returned an unexpected response',
    })
  })

  it('returns null when the game does not exist', async () => {
    respondWith([])

    await expect(getGameById(1)).resolves.toBeNull()
  })

  it('maps a rate limit to TOO_MANY_REQUESTS', async () => {
    respondWith(igdbError(429))

    await expect(searchGames('Zelda')).rejects.toMatchObject({
      kind: 'TOO_MANY_REQUESTS',
      details: { code: APP_ERROR_CODES.IGDB_BUSY },
    })
  })

  it('retries once after a rejected token, then fails', async () => {
    respondWith(igdbError(401))

    await expect(searchGames('Zelda')).rejects.toMatchObject({ kind: 'INTERNAL_SERVER_ERROR' })
    const igdbCalls = post.mock.calls.filter(([url]) => String(url).includes('/games'))
    expect(igdbCalls).toHaveLength(2)
  })

  it('recovers when the retry after a rejected token succeeds', async () => {
    respondWith(igdbError(401), [validGame])

    await expect(searchGames('Zelda')).resolves.toMatchObject({ count: 1 })
  })

  it('rejects an empty search before calling IGDB', async () => {
    await expect(searchGames('   ')).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    expect(post).not.toHaveBeenCalled()
  })
})
