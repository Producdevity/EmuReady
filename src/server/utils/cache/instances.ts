import { LRUCache } from 'lru-cache'
import { CACHE_DURATIONS } from '@/data/constants'
import type { IgdbSearchResult } from '@/features/games/catalog/server/igdb-game.service'
import type { GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import type {
  BrowsedGame,
  DeviceRatings,
} from '@/features/reports/games/server/browse-games.repository'
import type { DeviceCatalog } from '@/features/reports/hardware-results/server/device-catalog.types'
import type {
  DeviceResults,
  EmulatorList,
  EmulatorResults,
} from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import type {
  DeviceSystems,
  EmulatorSettings,
  ReportRatings,
  WellRatedGames,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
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

/** By systems and search text. The games of one search, for every user. */
export const igdbSearchCache = new LRUCache<string, readonly IgdbSearchResult[]>({
  ttl: CACHE_DURATIONS.EXTRA_LONG,
  max: 500,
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

export const reportRatingsCache = new LRUCache<string, ReportRatings>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 1_000,
})

export const wellRatedGamesCache = new LRUCache<string, WellRatedGames>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 1_000,
})

export const deviceSystemsCache = new LRUCache<string, DeviceSystems>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 1_000,
})

export const emulatorSettingsCache = new LRUCache<string, EmulatorSettings>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 200,
})

export const emulatorListCache = new LRUCache<string, EmulatorList>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 200,
})

export const emulatorResultsCache = new LRUCache<string, EmulatorResults>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 500,
})

/** One entry with adult games and one without them. */
export const deviceCatalogCache = new LRUCache<string, DeviceCatalog>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 2,
})

export const deviceResultsCache = new LRUCache<string, DeviceResults>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 500,
})

export function clearHardwareResultCaches(): void {
  emulatorListCache.clear()
  emulatorResultsCache.clear()
  deviceCatalogCache.clear()
  deviceResultsCache.clear()
}

export const gameAnswerCache = new LRUCache<string, { answer: GameAnswer | null }>({
  ttl: CACHE_DURATIONS.MEDIUM,
  max: 5_000,
})

export function clearRatingCaches(): void {
  reportRatingsCache.clear()
  wellRatedGamesCache.clear()
  deviceSystemsCache.clear()
  emulatorSettingsCache.clear()
  gameAnswerCache.clear()
  clearHardwareResultCaches()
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
