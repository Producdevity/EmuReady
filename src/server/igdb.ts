import axios from 'axios'
import * as z from 'zod'
import { APP_ERROR_CODES, AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import {
  IGDB_ADULT_THEME_IDS,
  IGDBGameCategory,
  IGDBGameSchema,
  IGDBPlatformSchema,
} from '@/types/igdb'
import getErrorMessage from '@/utils/getErrorMessage'
import { ms } from '@/utils/time'
import type {
  IGDBGame,
  IGDBPlatform,
  IGDBSearchResponse,
  GameImageOption,
  IGDBPlatformCategory,
} from '@/types/igdb'

const IGDB_BASE_URL = 'https://api.igdb.com/v4'
const IGDB_IMAGE_BASE_URL = 'https://images.igdb.com/igdb/image/upload'
const IGDB_TIMEOUT = ms.seconds(10)

export const DEFAULT_ALLOWED_GAME_TYPES = [
  IGDBGameCategory.MAIN_GAME,
  IGDBGameCategory.EXPANSION,
  IGDBGameCategory.STANDALONE_EXPANSION,
  IGDBGameCategory.REMAKE,
  IGDBGameCategory.REMASTER,
  IGDBGameCategory.EXPANDED_GAME,
  IGDBGameCategory.PORT,
  IGDBGameCategory.BUNDLE,
  IGDBGameCategory.PACK,
] as const

const IMAGE_FIELDS = ['id', 'image_id', 'url', 'width', 'height']

const GAME_FIELDS = [
  'id',
  'name',
  'summary',
  'storyline',
  'first_release_date',
  'category',
  ...['cover', 'artworks', 'screenshots'].flatMap((image) =>
    IMAGE_FIELDS.map((field) => `${image}.${field}`),
  ),
  'platforms.id',
  'platforms.name',
  'platforms.abbreviation',
  'platforms.category',
  'genres.id',
  'genres.name',
  'themes.id',
  'themes.name',
].join(',')

interface BuildGamesSearchQueryOptions {
  query: string
  platformId?: number | readonly number[] | null
  limit: number
  includeAllCategories: boolean
}

// The backslash goes first so the one added for a quote is not escaped again.
export function escapeApicalypseString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

export function buildGamesSearchQuery(options: BuildGamesSearchQueryOptions): string {
  let igdbQuery = `search "${escapeApicalypseString(options.query.trim())}"; fields ${GAME_FIELDS};`

  const whereConditions: string[] = []

  if (typeof options.platformId === 'number') {
    whereConditions.push(`platforms = [${options.platformId}]`)
  } else if (options.platformId) {
    whereConditions.push(`platforms = (${options.platformId.join(',')})`)
  }

  if (!options.includeAllCategories) {
    whereConditions.push(`game_type = (${DEFAULT_ALLOWED_GAME_TYPES.join(',')})`)
  }

  if (whereConditions.length > 0) {
    igdbQuery += ` where ${whereConditions.join(' & ')};`
  }

  igdbQuery += ` limit ${options.limit};`

  return igdbQuery
}

function getClientId(): string {
  const clientId = process.env.NEXT_PUBLIC_IGDB_CLIENT_ID
  if (!clientId) {
    AppError.internalError('NEXT_PUBLIC_IGDB_CLIENT_ID environment variable is required')
  }
  return clientId
}

function getClientSecret(): string {
  const clientSecret = process.env.IGDB_CLIENT_KEY
  if (!clientSecret) {
    AppError.internalError('IGDB_CLIENT_KEY environment variable is required')
  }
  return clientSecret
}

const TOKEN_EXPIRY_MARGIN_SECONDS = 300

let accessToken: string | null = null
let tokenExpiry: number | null = null

const tokenResponseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
})

async function getAccessToken(): Promise<string> {
  if (accessToken && tokenExpiry && Date.now() < tokenExpiry) {
    return accessToken
  }

  let data: unknown
  try {
    const response = await axios.post('https://id.twitch.tv/oauth2/token', null, {
      params: {
        client_id: getClientId(),
        client_secret: getClientSecret(),
        grant_type: 'client_credentials',
      },
      timeout: IGDB_TIMEOUT,
    })
    data = response.data
  } catch (error) {
    logger.error('IGDB access token request failed', error)
    return AppError.internalError(`Failed to get IGDB access token: ${getErrorMessage(error)}`)
  }

  const token = tokenResponseSchema.safeParse(data)
  if (!token.success) {
    logger.error('IGDB access token response was malformed', token.error)
    return AppError.internalError('IGDB returned an unexpected access token response')
  }

  accessToken = token.data.access_token
  tokenExpiry = Date.now() + (token.data.expires_in - TOKEN_EXPIRY_MARGIN_SECONDS) * 1000

  return accessToken
}

async function postToIgdb(
  endpoint: string,
  body: string,
  retryOnExpiredToken = true,
): Promise<unknown> {
  const token = await getAccessToken()

  try {
    const response = await axios.post<unknown>(`${IGDB_BASE_URL}${endpoint}`, body, {
      headers: {
        'Client-ID': getClientId(),
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      timeout: IGDB_TIMEOUT,
    })

    return response.data
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status

      if (status === 401 && retryOnExpiredToken) {
        accessToken = null
        tokenExpiry = null
        return postToIgdb(endpoint, body, false)
      }

      logger.error('IGDB request failed', error, {
        endpoint,
        status,
        payload: error.response?.data,
      })

      if (status === 429) {
        return AppError.tooManyRequests('IGDB rate limit reached.', {
          code: APP_ERROR_CODES.IGDB_BUSY,
        })
      }

      return AppError.internalError(
        `IGDB API error on ${endpoint}: ${status ?? 'no response'} ${error.response?.statusText ?? ''}`.trim(),
      )
    }

    logger.error('IGDB request failed', error, { endpoint })
    return AppError.internalError(`Failed to fetch from IGDB API: ${getErrorMessage(error)}`)
  }
}

async function makeRequest<T extends z.ZodType>(
  endpoint: string,
  body: string,
  schema: T,
): Promise<z.output<T>> {
  const data = await postToIgdb(endpoint, body)
  const parsed = schema.safeParse(data)

  if (!parsed.success) {
    logger.error('IGDB response did not match the expected shape', parsed.error, { endpoint })
    return AppError.internalError('IGDB returned an unexpected response', parsed.error)
  }

  return parsed.data
}

function buildImageUrl(
  imageId: string,
  size:
    | 'thumb'
    | 'cover_small'
    | 'cover_big'
    | 'screenshot_med'
    | 'screenshot_big'
    | '1080p'
    | 'screenshot_huge' = 'cover_big',
): string {
  return `${IGDB_IMAGE_BASE_URL}/t_${size}/${imageId}.jpg`
}

export function isAdultContent(game: IGDBGame): boolean {
  if (game.themes?.some((theme) => IGDB_ADULT_THEME_IDS.includes(theme.id))) return true

  // TODO(EMU-63): also check age ratings (PEGI 18, ESRB M/AO).

  return false
}

export function extractGameImages(game: IGDBGame): {
  imageUrl: string | null
  boxartUrl: string | null
  bannerUrl: string | null
} {
  const result = {
    imageUrl: null as string | null,
    boxartUrl: null as string | null,
    bannerUrl: null as string | null,
  }

  if (game.cover?.image_id) {
    result.boxartUrl = buildImageUrl(game.cover.image_id, 'cover_big')
    result.imageUrl = result.boxartUrl
  }

  if (game.artworks && game.artworks.length > 0) {
    const widestArtwork = game.artworks.reduce((prev, current) => {
      const prevRatio = prev.width / prev.height
      const currentRatio = current.width / current.height
      return currentRatio > prevRatio ? current : prev
    })

    if (widestArtwork.image_id) {
      result.bannerUrl = buildImageUrl(widestArtwork.image_id, 'screenshot_big')
    }
  }

  if (!result.bannerUrl && game.screenshots && game.screenshots.length > 0) {
    const screenshot = game.screenshots[0]
    if (screenshot.image_id) {
      result.bannerUrl = buildImageUrl(screenshot.image_id, 'screenshot_big')
    }
  }

  if (!result.imageUrl && game.screenshots && game.screenshots.length > 0) {
    const screenshot = game.screenshots[0]
    if (screenshot.image_id) {
      result.imageUrl = buildImageUrl(screenshot.image_id, 'screenshot_med')
    }
  }

  return result
}

export async function searchGames(
  query: string,
  platformId?: number | readonly number[] | null,
  limit = 20,
  includeAllCategories = false,
): Promise<IGDBSearchResponse> {
  if (!query.trim()) return AppError.badRequest('Search query cannot be empty')

  const igdbQuery = buildGamesSearchQuery({
    query,
    platformId,
    limit,
    includeAllCategories,
  })

  const games = await makeRequest('/games', igdbQuery, z.array(IGDBGameSchema))

  return {
    games,
    count: games.length,
  }
}

export async function getGameById(gameId: number): Promise<IGDBGame | null> {
  const query = `fields ${GAME_FIELDS}; where id = ${gameId};`

  const games = await makeRequest('/games', query, z.array(IGDBGameSchema))

  return games.length > 0 ? games[0] : null
}

export async function getGameImages(gameId: number): Promise<GameImageOption[]> {
  const game = await getGameById(gameId)

  if (!game) return []

  const images: GameImageOption[] = []

  if (game.cover?.image_id) {
    images.push({
      url: buildImageUrl(game.cover.image_id, 'cover_big'),
      type: 'cover',
      width: game.cover.width,
      height: game.cover.height,
    })
  }

  if (game.artworks) {
    game.artworks.forEach((artwork) => {
      if (artwork.image_id) {
        images.push({
          url: buildImageUrl(artwork.image_id, 'screenshot_big'),
          type: 'artwork',
          width: artwork.width,
          height: artwork.height,
        })
      }
    })
  }

  if (game.screenshots) {
    game.screenshots.forEach((screenshot) => {
      if (screenshot.image_id) {
        images.push({
          url: buildImageUrl(screenshot.image_id, 'screenshot_big'),
          type: 'screenshot',
          width: screenshot.width,
          height: screenshot.height,
        })
      }
    })
  }

  return images
}

export function buildPlatformsSearchQuery(query: string, category?: IGDBPlatformCategory): string {
  let igdbQuery = `search "${escapeApicalypseString(query.trim())}"; fields id,name,abbreviation,category;`

  if (category !== null && category !== undefined) {
    igdbQuery += ` where category = ${category};`
  }

  return `${igdbQuery} limit 50;`
}

export async function searchPlatforms(
  query: string,
  category?: IGDBPlatformCategory,
): Promise<IGDBPlatform[]> {
  return makeRequest(
    '/platforms',
    buildPlatformsSearchQuery(query, category),
    z.array(IGDBPlatformSchema),
  )
}
