import { browsedGamesCache, gameStatsCache } from '@/server/utils/cache/instances'

export const GAME_STATS_CACHE_KEY = 'game-stats'

export function clearGameCaches(): void {
  gameStatsCache.delete(GAME_STATS_CACHE_KEY)
  browsedGamesCache.clear()
}
