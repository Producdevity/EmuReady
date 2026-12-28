import { isAxiosError } from 'axios'
import { LRUCache } from 'lru-cache'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { isGitHubRateLimit } from '@/server/utils/github-releases'
import { ms } from '@/utils/time'
import { fetchReleases, type Snapshot } from './github'
import type {
  ReleaseQuery,
  ReleaseResult,
} from '@/features/emulators/releases/shared/release.schemas'

const FRESH_FOR = ms.minutes(15)
const RETRY_AFTER = ms.minutes(2)
const WINDOW = ms.hours(1)
const MAX_REQUESTS = 2_000
const MAX_PENDING = 48
const MAX_ENTRIES = 512
const MAX_CACHE_BYTES = 64 * 1024 * 1024

interface Entry {
  snapshot: Snapshot | undefined
  retryAt: number
  failure: 'rate-limit' | 'error' | null
}

const cache = new LRUCache<string, Entry>({
  max: MAX_ENTRIES,
  maxSize: MAX_CACHE_BYTES,
  sizeCalculation: (entry) => Buffer.byteLength(JSON.stringify(entry)),
})
const pending = new Map<string, Promise<Entry>>()
const requests: number[] = []
let limitedUntil = 0

function canRequest(now: number) {
  if (now < limitedUntil || pending.size >= MAX_PENDING) return false
  while (requests.length && requests[0] <= now - WINDOW) requests.shift()
  if (requests.length >= MAX_REQUESTS) return false
  requests.push(now)
  return true
}

function resetTime(error: unknown) {
  const headers = isAxiosError(error) ? error.response?.headers : undefined
  const retry = Number(headers?.['retry-after'])
  const reset = Number(headers?.['x-ratelimit-reset'])
  const now = Date.now()
  if (Number.isFinite(retry) && retry > 0) return now + ms.seconds(retry)
  if (Number.isFinite(reset) && ms.seconds(reset) > now) return ms.seconds(reset)
  return now + RETRY_AFTER
}

async function refresh(input: ReleaseQuery, snapshot?: Snapshot): Promise<Entry> {
  try {
    const next = await fetchReleases(input, snapshot)
    return { snapshot: next, retryAt: Date.now() + FRESH_FOR, failure: null }
  } catch (error) {
    const limited = isGitHubRateLimit(error)
    if (limited) limitedUntil = Math.max(limitedUntil, resetTime(error))
    const status = isAxiosError(error) ? error.response?.status : undefined
    logger.warn('GitHub release lookup failed', { repo: input.repo, kind: input.kind, status })
    return {
      snapshot,
      retryAt: limited ? limitedUntil : Date.now() + RETRY_AFTER,
      failure: limited ? 'rate-limit' : 'error',
    }
  }
}

function answer(snapshot: Snapshot | undefined, failure: Entry['failure']): ReleaseResult {
  if (snapshot) return failure ? { ...snapshot.result, stale: true } : snapshot.result
  if (failure === 'rate-limit')
    AppError.tooManyRequests('Releases are temporarily unavailable. Try again later.')
  return AppError.internalError('Could not load releases. Try again later.')
}

export async function getReleases(input: ReleaseQuery): Promise<ReleaseResult> {
  const key = JSON.stringify(input)
  const cached = cache.get(key)
  const now = Date.now()
  if (cached && now < cached.retryAt) return answer(cached.snapshot, cached.failure)
  let request = pending.get(key)
  if (!request) {
    if (!canRequest(now)) return answer(cached?.snapshot, 'rate-limit')
    request = refresh(input, cached?.snapshot)
      .then((entry) => {
        cache.set(key, entry)
        return entry
      })
      .finally(() => pending.delete(key))
    pending.set(key, request)
  }
  const entry = await request
  return answer(entry.snapshot, entry.failure)
}
