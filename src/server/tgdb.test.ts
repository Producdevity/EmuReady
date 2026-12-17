import axios from 'axios'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { tgdbGamesCache, tgdbImagesCache, tgdbPlatformsCache } from '@/server/utils/cache'
import { getGameImages, getPlatforms, searchGames } from './tgdb'
import type {
  TGDBGamesByNameResponse,
  TGDBGamesImagesResponse,
  TGDBPlatformsResponse,
} from '@/types/tgdb'

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    isAxiosError: vi.fn(),
  },
}))

const API_KEY = 'tgdb-test-key'

const apiMetadata = {
  code: 200,
  status: 'Success',
  remaining_monthly_allowance: 1234,
  extra_allowance: 0,
  pages: {
    previous: `https://api.thegamesdb.net/v1/Games?apikey=${API_KEY}&page=1`,
    current: `https://api.thegamesdb.net/v1/Games?apikey=${API_KEY}&page=2`,
    next: `https://api.thegamesdb.net/v1/Games?apikey=${API_KEY}&page=3`,
  },
}

const baseUrl = {
  original: 'https://cdn.thegamesdb.net/images/original/',
  small: 'https://cdn.thegamesdb.net/images/small/',
  thumb: 'https://cdn.thegamesdb.net/images/thumb/',
  cropped_center_thumb: 'https://cdn.thegamesdb.net/images/cropped_center_thumb/',
  medium: 'https://cdn.thegamesdb.net/images/medium/',
  large: 'https://cdn.thegamesdb.net/images/large/',
}

function respondWith(data: unknown) {
  vi.mocked(axios.get).mockResolvedValueOnce({ data, status: 200, statusText: 'OK' })
}

describe('TGDB client', () => {
  beforeAll(() => {
    vi.stubEnv('THE_GAMES_DB_API_KEY', API_KEY)
  })

  beforeEach(() => {
    vi.clearAllMocks()
    tgdbGamesCache.clear()
    tgdbImagesCache.clear()
    tgdbPlatformsCache.clear()
  })

  it('returns game search results without pagination URLs or quota fields', async () => {
    const response: TGDBGamesByNameResponse = {
      ...apiMetadata,
      data: { count: 1, games: [{ id: 7, game_title: 'Zelda' }] },
      include: { boxart: { base_url: baseUrl, data: {} } },
    }
    respondWith(response)

    const result = await searchGames('zelda')

    expect(result).toEqual({ data: response.data, include: response.include })
    expect(JSON.stringify(result)).not.toContain(API_KEY)
  })

  it('returns game images without pagination URLs or quota fields', async () => {
    const response: TGDBGamesImagesResponse = {
      ...apiMetadata,
      data: { count: 0, base_url: baseUrl, images: {} },
    }
    respondWith(response)

    const result = await getGameImages([7])

    expect(result).toEqual({ data: response.data })
    expect(JSON.stringify(result)).not.toContain(API_KEY)
  })

  it('returns platforms without quota fields', async () => {
    const response: TGDBPlatformsResponse = {
      code: apiMetadata.code,
      status: apiMetadata.status,
      remaining_monthly_allowance: apiMetadata.remaining_monthly_allowance,
      extra_allowance: apiMetadata.extra_allowance,
      data: {
        count: 1,
        platforms: { '4911': { id: 4911, name: 'Nintendo Switch', alias: 'switch' } },
      },
    }
    respondWith(response)

    const result = await getPlatforms()

    expect(result).toEqual({ data: response.data })
  })
})
