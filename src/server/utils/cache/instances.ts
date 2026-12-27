import { LRUCache } from 'lru-cache'
import { CACHE_DURATIONS } from '@/data/constants'
import type {
  BrowsedGame,
  DeviceRatings,
} from '@/features/reports/games/server/browse-games.repository'
import type { ReportVerdict } from '@/features/reports/verdicts/shared/report-verdict.schemas'
import type { ListingType } from '@/schemas/common'
import type { BatchBySteamAppIdsResponse, DeviceCompatibilityResponse } from '@/schemas/mobile'
import type { TGDBGamesByName, TGDBGamesImages, TGDBPlatforms, GameImageOption } from '@/types/tgdb'

export const gameStatsCache = new LRUCache<
  string,
  {
    pending: number
    approved: number
    rejected: number
    total: number
  }
>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 100,
})

export const listingStatsCache = new LRUCache<
  string,
  {
    pending: number
    approved: number
    rejected: number
    total: number
  }
>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 100,
})

export const tgdbGamesCache = new LRUCache<string, TGDBGamesByName>({
  ttl: CACHE_DURATIONS.LONG,
  max: 200,
})

export const tgdbImagesCache = new LRUCache<string, TGDBGamesImages>({
  ttl: CACHE_DURATIONS.LONG,
  max: 200,
})

export const tgdbPlatformsCache = new LRUCache<string, TGDBPlatforms>({
  ttl: CACHE_DURATIONS.EXTRA_LONG,
  max: 10,
})

export const tgdbImageUrlsCache = new LRUCache<
  string,
  {
    boxartUrl?: string
    bannerUrl?: string
  }
>({
  ttl: CACHE_DURATIONS.LONG,
  max: 500,
})

export const tgdbGameImagesCache = new LRUCache<string, Record<string, GameImageOption[]>>({
  ttl: CACHE_DURATIONS.LONG,
  max: 100,
})

export const steamBatchQueryCache = new LRUCache<string, BatchBySteamAppIdsResponse>({
  ttl: CACHE_DURATIONS.LONG,
  max: 100,
})

export const catalogCompatibilityCache = new LRUCache<string, DeviceCompatibilityResponse>({
  ttl: CACHE_DURATIONS.LONG,
  max: 500,
})

export function invalidateCatalogCompatibilityCacheForDevice(deviceId: string): number {
  const prefix = `device:${deviceId}:`
  let deleted = 0

  for (const key of catalogCompatibilityCache.keys()) {
    if (!key.startsWith(prefix)) continue
    if (catalogCompatibilityCache.delete(key)) deleted++
  }

  return deleted
}

export const reportVerdictCache = new LRUCache<string, ReportVerdict>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 20_000,
})

export function reportVerdictCacheKey(kind: ListingType, gameId: string, audience: string): string {
  return `${kind}:${gameId}:${audience}`
}

export function invalidateReportVerdictsForGame(kind: ListingType, gameId: string): number {
  const prefix = reportVerdictCacheKey(kind, gameId, '')
  let deleted = 0

  for (const key of reportVerdictCache.keys()) {
    if (!key.startsWith(prefix)) continue
    if (reportVerdictCache.delete(key)) deleted++
  }

  return deleted
}

/** One entry, because all games are read at once. */
export const browsedGamesCache = new LRUCache<'games', Promise<readonly BrowsedGame[]>>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 1,
})

export const deviceRatingsCache = new LRUCache<string, Promise<DeviceRatings>>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 200,
})

export function invalidateBrowsedGames(deviceIds: Iterable<string>): void {
  browsedGamesCache.clear()
  for (const deviceId of deviceIds) deviceRatingsCache.delete(deviceId)
}
