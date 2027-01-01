import { LRUCache } from 'lru-cache'
import { type LimitDecision } from '@/server/utils/request-limit'
import { ms } from '@/utils/time'
import { type ApiKey } from '@orm/client'

export type AuthorizedKey = Pick<
  ApiKey,
  'id' | 'isSystemKey' | 'burstQuota' | 'weeklyQuota' | 'monthlyQuota' | 'expiresAt'
>

interface ExhaustedQuota extends Pick<LimitDecision, 'max' | 'windowMs'> {
  endsAt: number
}

/** A key revoked in another server process works for this long. */
export const API_KEY_CACHE_MS = ms.minutes(1)
const MAX_CACHED_KEYS = 10_000

const createApiKeyCache = () => ({
  /** By the hash of the whole key. Unknown keys are kept as null. */
  lookups: new LRUCache<string, Promise<AuthorizedKey | null>>({
    max: MAX_CACHED_KEYS,
    ttl: API_KEY_CACHE_MS,
  }),
  exhaustedQuotas: new LRUCache<string, ExhaustedQuota>({
    max: MAX_CACHED_KEYS,
    ttl: API_KEY_CACHE_MS,
  }),
})

declare global {
  var sharedApiKeyCache: ReturnType<typeof createApiKeyCache> | undefined
}

// Production server bundles can evaluate this module independently in the same process.
export const apiKeyCache = (globalThis.sharedApiKeyCache ??= createApiKeyCache())

export function clearApiKeyCache(): void {
  apiKeyCache.lookups.clear()
  apiKeyCache.exhaustedQuotas.clear()
}
