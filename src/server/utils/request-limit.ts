import { LRUCache } from 'lru-cache'
import { AppError } from '@/lib/errors'

const MAX_TRACKED_USERS = 10_000

interface RequestLimitOptions {
  max: number
  windowMs: number
}

/** Counts per server process. */
export class RequestLimit {
  private readonly counts: LRUCache<string, number>

  constructor(private readonly options: RequestLimitOptions) {
    this.counts = new LRUCache({
      max: MAX_TRACKED_USERS,
      ttl: options.windowMs,
      noUpdateTTL: true,
    })
  }

  consume(userId: string): void {
    const count = this.counts.get(userId) ?? 0
    if (count >= this.options.max) AppError.tooManyRequests()
    this.counts.set(userId, count + 1)
  }

  clear(): void {
    this.counts.clear()
  }
}
