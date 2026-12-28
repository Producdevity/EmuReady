import axios, { type AxiosResponse } from 'axios'
import { isIncludedIn } from 'remeda'
import { CACHE_DURATIONS } from '@/data/constants'
import { isValidImageUrl } from '@/lib/tgdb-utils'
import {
  tgdbGamesCache,
  tgdbImagesCache,
  tgdbPlatformsCache,
  tgdbImageUrlsCache,
  tgdbGameImagesCache,
  createCacheKey,
} from '@/server/utils/cache'
import scoreGameMatch from '@/server/utils/scoreGameMatch'
import { TGDB_GAME_IMAGE_TYPES } from '@/types/tgdb'
import getErrorMessage from '@/utils/getErrorMessage'
import { getPlatformId } from '@/utils/system-platform-mapping'
import type {
  TGDBGamesByName,
  TGDBGamesByNameResponse,
  TGDBGamesImages,
  TGDBGamesImagesResponse,
  TGDBPlatforms,
  TGDBPlatformsResponse,
  GameImageOption,
} from '@/types/tgdb'

class TGDBError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public endpoint?: string,
  ) {
    super(message)
    this.name = 'TGDBError'
  }
}

const TGDB_BASE_URL = 'https://api.thegamesdb.net'

function getApiKey(): string {
  const apiKey = process.env.THE_GAMES_DB_API_KEY
  if (!apiKey) {
    throw new Error('THE_GAMES_DB_API_KEY environment variable is required')
  }
  return apiKey
}

async function makeRequest<T>(
  endpoint: string,
  params: Record<string, string | number> = {},
): Promise<T> {
  try {
    const response: AxiosResponse<T> = await axios.get(`${TGDB_BASE_URL}${endpoint}`, {
      params: { apikey: getApiKey(), ...params },
      headers: { 'User-Agent': 'EmuReady/1.0' },
    })

    return response.data
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status
      const statusText = error.response?.statusText ?? 'Unknown error'
      const payload = error.response?.data ? JSON.stringify(error.response.data) : ''

      throw new TGDBError(`TGDB API error: ${status} ${statusText} – ${payload}`, status, endpoint)
    }

    throw new TGDBError(
      `Failed to fetch from TGDB API: ${getErrorMessage(error)}`,
      undefined,
      endpoint,
    )
  }
}

export async function searchGames(
  query: string,
  systemKey?: string | null,
  page = 1,
  _pageSize = 10,
): Promise<TGDBGamesByName> {
  if (!query.trim()) {
    throw new TGDBError('Search query cannot be empty')
  }

  const tgdbPlatformId = getPlatformId('tgdb', systemKey)

  const cacheKey = createCacheKey('tgdb:searchGames', query.trim(), systemKey ?? 'none', page)

  const cached = tgdbGamesCache.get(cacheKey)
  if (cached) return cached

  const params: Record<string, string | number> = {
    name: query.trim(),
    page: page.toString(),
    include: 'boxart',
  }

  if (tgdbPlatformId) params['filter[platform]'] = tgdbPlatformId.toString()

  const response = await makeRequest<TGDBGamesByNameResponse>('/v1.1/Games/ByGameName', params)

  if (response.data.games.length > 0) {
    const scoredResults = response.data.games.map((game, originalIndex) => ({
      game,
      score: scoreGameMatch(game.game_title, query.trim()),
      originalIndex,
    }))

    scoredResults.sort((a, b) =>
      b.score !== a.score ? b.score - a.score : a.originalIndex - b.originalIndex,
    )

    response.data.games = scoredResults.map((item) => item.game)
  }

  const result: TGDBGamesByName = { data: response.data, include: response.include }
  tgdbGamesCache.set(cacheKey, result)

  return result
}

export async function getGameImages(gameIds: number[]): Promise<TGDBGamesImages> {
  if (gameIds.length === 0) {
    throw new TGDBError('At least one game ID is required')
  }

  const sortedIds = [...gameIds].sort((a, b) => a - b)
  const cacheKey = createCacheKey('tgdb:getGameImages', sortedIds.join(','))

  const cached = tgdbImagesCache.get(cacheKey)
  if (cached) return cached

  const response = await makeRequest<TGDBGamesImagesResponse>('/v1/Games/Images', {
    games_id: gameIds.join(','),
    'filter[type]': TGDB_GAME_IMAGE_TYPES.join(','),
  })

  const result: TGDBGamesImages = { data: response.data }
  tgdbImagesCache.set(cacheKey, result)

  return result
}

export async function getPlatforms(): Promise<TGDBPlatforms> {
  const cacheKey = createCacheKey('tgdb:getPlatforms')

  const cached = tgdbPlatformsCache.get(cacheKey)
  if (cached) {
    return cached
  }

  const response = await makeRequest<TGDBPlatformsResponse>('/v1/Platforms')

  const result: TGDBPlatforms = { data: response.data }
  tgdbPlatformsCache.set(cacheKey, result, { ttl: CACHE_DURATIONS.EXTRA_LONG })

  return result
}

export async function getGameImageUrls(
  gameId: number,
): Promise<{ boxartUrl?: string; bannerUrl?: string }> {
  const cacheKey = createCacheKey('tgdb:getGameImageUrls', gameId)

  const cached = tgdbImageUrlsCache.get(cacheKey)
  if (cached) return cached

  try {
    const imagesResponse = await getGameImages([gameId])

    const gameIdStr = gameId.toString()
    const gameImagesData = imagesResponse.data.images[gameIdStr] ?? []

    const validImages = gameImagesData
      .filter((image) => image.filename && imagesResponse.data.base_url)
      .map((image) => ({
        ...image,
        fullUrl: `${imagesResponse.data.base_url.original}${image.filename}`,
      }))
      .filter((image) => isValidImageUrl(image.fullUrl))

    const boxartUrl = validImages.find((img) => img.type === 'boxart')?.fullUrl
    let bannerUrl = validImages.find((img) => img.type === 'banner')?.fullUrl

    bannerUrl ??= validImages.find(
      (img) => img.type === 'fanart' || img.type === 'clearlogo',
    )?.fullUrl

    const result = { boxartUrl, bannerUrl: bannerUrl ? bannerUrl : boxartUrl }

    tgdbImageUrlsCache.set(cacheKey, result)

    return result
  } catch (error) {
    console.error(`❌ Error fetching game image URLs from TGDB for game ${gameId}:`, error)
    return {}
  }
}

export async function searchGameImages(
  query: string,
  systemKey?: string | null,
): Promise<Map<number, GameImageOption[]>> {
  const cacheKey = createCacheKey('tgdb:searchGameImages', query.trim(), systemKey ?? 'none')

  const cached = tgdbGameImagesCache.get(cacheKey)
  if (cached) {
    const resultMap = new Map<number, GameImageOption[]>()
    Object.entries(cached).forEach(([gameId, images]) => {
      resultMap.set(parseInt(gameId), images)
    })
    return resultMap
  }

  const gamesResponse = await searchGames(query, systemKey, 1, 20)
  const gameImageMap = new Map<number, GameImageOption[]>()

  if (gamesResponse.data.games.length === 0) {
    tgdbGameImagesCache.set(cacheKey, {})
    return gameImageMap
  }

  try {
    const gameIds = gamesResponse.data.games.map((game) => game.id)
    const imagesResponse = await getGameImages(gameIds)

    gamesResponse.data.games.forEach((game) => {
      const boxartImages = createBoxartImages(game, gamesResponse)
      const otherImages = createOtherImages(game, imagesResponse)

      const allImages = [...boxartImages, ...otherImages]
      const uniqueImages = allImages.reduce((acc, image) => {
        const existingImage = acc.find((existing) => existing.url === image.url)
        return existingImage ? acc : [...acc, image]
      }, [] as GameImageOption[])

      if (uniqueImages.length > 0) gameImageMap.set(game.id, uniqueImages)
    })

    const cacheObject: Record<string, GameImageOption[]> = {}
    gameImageMap.forEach((images, gameId) => {
      cacheObject[gameId.toString()] = images
    })
    tgdbGameImagesCache.set(cacheKey, cacheObject)
  } catch (error) {
    console.error('Error fetching game images from TGDB:', error)
  }

  return gameImageMap
}

function createBoxartImages(
  game: TGDBGamesByName['data']['games'][0],
  gamesResponse: TGDBGamesByName,
): GameImageOption[] {
  const gameIdStr = game.id.toString()
  const boxart = gamesResponse.include?.boxart
  const boxartData = boxart?.data[gameIdStr]

  if (!boxartData || !boxart?.base_url) return []

  return boxartData
    .filter((image) => image.filename)
    .map((image, index) => {
      const url = `${boxart.base_url.original}${image.filename}`
      return {
        filename: image.filename,
        url,
        resolution: image.resolution,
        id: image.id,
        index,
      }
    })
    .filter((boxart) => isValidImageUrl(boxart.url))
    .map((boxart) => ({
      id: `tgdb-${game.id}-boxart-${boxart.id}`,
      url: boxart.url,
      type: 'boxart' as const,
      source: 'tgdb' as const,
      gameId: game.id,
      gameName: game.game_title,
      width: boxart.resolution ? parseInt(boxart.resolution.split('x')[0]) : undefined,
      height: boxart.resolution ? parseInt(boxart.resolution.split('x')[1]) : undefined,
    }))
}

function createOtherImages(
  game: TGDBGamesByName['data']['games'][0],
  imagesResponse: TGDBGamesImages,
): GameImageOption[] {
  const gameIdStr = game.id.toString()
  const gameImagesData = imagesResponse.data.images[gameIdStr] ?? []

  return imagesResponse.data.base_url
    ? gameImagesData
        .filter((image) => image.filename)
        .map((image) => ({
          ...image,
          url: `${imagesResponse.data.base_url.original}${image.filename}`,
        }))
        .filter((image) => isValidImageUrl(image.url))
        .flatMap(({ type, ...image }) =>
          isIncludedIn(type, TGDB_GAME_IMAGE_TYPES)
            ? {
                id: `tgdb-${game.id}-${type}-${image.id}`,
                url: image.url,
                type,
                source: 'tgdb' as const,
                gameId: game.id,
                gameName: game.game_title,
                width: image.resolution ? parseInt(image.resolution.split('x')[0]) : undefined,
                height: image.resolution ? parseInt(image.resolution.split('x')[1]) : undefined,
              }
            : [],
        )
    : []
}
