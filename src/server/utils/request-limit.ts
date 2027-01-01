import { LRUCache } from 'lru-cache'
import { AppError } from '@/lib/errors'

const MAX_TRACKED_CLIENTS = 10_000

interface RequestLimitOptions {
  max: number
  windowMs: number
}

export interface LimitDecision extends RequestLimitOptions {
  isAllowed: boolean
  retryAfterMs: number
}

/** Counts per server process. */
export class RequestLimit {
  private readonly counts: LRUCache<string, number>

  constructor(private readonly options: RequestLimitOptions) {
    this.counts = new LRUCache({
      max: MAX_TRACKED_CLIENTS,
      ttl: options.windowMs,
      noUpdateTTL: true,
    })
  }

  take(clientId: string): LimitDecision {
    const count = this.counts.get(clientId) ?? 0
    if (count >= this.options.max) {
      const retryAfterMs = this.counts.getRemainingTTL(clientId)
      return { ...this.options, isAllowed: false, retryAfterMs }
    }
    this.counts.set(clientId, count + 1)
    return { ...this.options, isAllowed: true, retryAfterMs: 0 }
  }

  giveBack(clientId: string): void {
    const count = this.counts.get(clientId)
    if (count) this.counts.set(clientId, count - 1)
  }

  consume(userId: string): void {
    if (!this.take(userId).isAllowed) AppError.tooManyRequests()
  }

  clear(): void {
    this.counts.clear()
  }
}
