import { isAxiosError } from 'axios'
import { LRUCache } from 'lru-cache'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { isGitHubRateLimit } from '@/server/utils/github-releases'
import { ms } from '@/utils/time'
import { fetchReleases, type Snapshot } from './github'
import type {
  GitHubReleaseQuery,
  GitHubReleaseResult,
} from '@/features/github-releases/shared/github-release.schemas'

const FRESH_FOR = ms.minutes(15)
const RETRY_AFTER = ms.minutes(2)
const REQUEST_WINDOW = ms.hours(1)
const MEGABYTE = 1024 * 1024

interface Limits {
  requestsPerHour: number
  parallelRequests: number
  entries: number
  bytes: number
}

const LIST_LIMITS: Limits = {
  requestsPerHour: 2_000,
  parallelRequests: 48,
  entries: 512,
  bytes: 64 * MEGABYTE,
}
/** Anyone can ask for any tag, so made-up tags must not use up the room for the lists. */
const TAG_LIMITS: Limits = {
  requestsPerHour: 500,
  parallelRequests: 12,
  entries: 256,
  bytes: 16 * MEGABYTE,
}

interface Entry {
  snapshot: Snapshot | undefined
  retryAt: number
  failure: 'rate-limit' | 'error' | null
}

let limitedUntil = 0

function resetTime(error: unknown): number {
  const headers = isAxiosError(error) ? error.response?.headers : undefined
  const retry = Number(headers?.['retry-after'])
  const reset = Number(headers?.['x-ratelimit-reset'])
  const now = Date.now()
  if (Number.isFinite(retry) && retry > 0) return now + ms.seconds(retry)
  if (Number.isFinite(reset) && ms.seconds(reset) > now) return ms.seconds(reset)
  return now + RETRY_AFTER
}

/** Leaves out the error itself, which holds the request headers with the GitHub token. */
function logFailure({ repo, kind }: GitHubReleaseQuery, error: unknown) {
  logger.warn('GitHub release lookup failed', {
    repo,
    kind,
    status: isAxiosError(error) ? error.response?.status : undefined,
    reason: isAxiosError(error) ? error.code : error instanceof Error ? error.name : undefined,
  })
}

async function refresh(query: GitHubReleaseQuery, snapshot?: Snapshot): Promise<Entry> {
  try {
    const next = await fetchReleases(query, snapshot)
    return { snapshot: next, retryAt: Date.now() + FRESH_FOR, failure: null }
  } catch (error) {
    const isLimited = isGitHubRateLimit(error)
    if (isLimited) limitedUntil = Math.max(limitedUntil, resetTime(error))
    logFailure(query, error)
    return {
      snapshot,
      retryAt: isLimited ? limitedUntil : Date.now() + RETRY_AFTER,
      failure: isLimited ? 'rate-limit' : 'error',
    }
  }
}

function answer({ snapshot, failure }: Pick<Entry, 'snapshot' | 'failure'>): GitHubReleaseResult {
  if (snapshot) {
    if (!snapshot.result) return AppError.notFound('GitHub project')
    return failure ? { ...snapshot.result, stale: true } : snapshot.result
  }
  return failure === 'rate-limit'
    ? AppError.tooManyRequests('Releases are temporarily unavailable. Try again later.')
    : AppError.internalError('Could not load releases. Try again later.')
}

function createCatalog(limits: Limits) {
  const cache = new LRUCache<string, Entry>({
    max: limits.entries,
    maxSize: limits.bytes,
    sizeCalculation: (entry) => Buffer.byteLength(JSON.stringify(entry)),
  })
  const pending = new Map<string, Promise<Entry>>()
  const requests: number[] = []

  function canRequest(now: number): boolean {
    if (now < limitedUntil || pending.size >= limits.parallelRequests) return false
    while (requests.length > 0 && requests[0] <= now - REQUEST_WINDOW) requests.shift()
    if (requests.length >= limits.requestsPerHour) return false
    requests.push(now)
    return true
  }

  return async function read(query: GitHubReleaseQuery): Promise<GitHubReleaseResult> {
    const key = JSON.stringify(query)
    const cached = cache.get(key)
    const now = Date.now()
    if (cached && now < cached.retryAt) return answer(cached)

    let request = pending.get(key)
    if (!request) {
      if (!canRequest(now)) return answer({ snapshot: cached?.snapshot, failure: 'rate-limit' })
      request = refresh(query, cached?.snapshot)
        .then((entry) => {
          cache.set(key, entry)
          return entry
        })
        .finally(() => pending.delete(key))
      pending.set(key, request)
    }
    return answer(await request)
  }
}

const readList = createCatalog(LIST_LIMITS)
const readTag = createCatalog(TAG_LIMITS)

export function getGitHubReleases(query: GitHubReleaseQuery): Promise<GitHubReleaseResult> {
  return query.kind === 'tag' ? readTag(query) : readList(query)
}
