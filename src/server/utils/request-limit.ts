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
  private readonly windows: LRUCache<string, { count: number }>

  constructor(private readonly options: RequestLimitOptions) {
    this.windows = new LRUCache({ max: MAX_TRACKED_CLIENTS, ttl: options.windowMs })
  }

  take(clientId: string): LimitDecision {
    const window = this.windows.get(clientId) ?? this.startWindow(clientId)
    if (window.count >= this.options.max) {
      const retryAfterMs = this.windows.getRemainingTTL(clientId)
      return { ...this.options, isAllowed: false, retryAfterMs }
    }
    window.count += 1
    return { ...this.options, isAllowed: true, retryAfterMs: 0 }
  }

  private startWindow(clientId: string) {
    const window = { count: 0 }
    this.windows.set(clientId, window)
    return window
  }

  /** The returned function takes one request off the current window, never off a later one. */
  prepareGiveBack(clientId: string): () => void {
    const window = this.windows.get(clientId)
    return () => {
      if (window && window.count > 0) window.count -= 1
    }
  }

  consume(userId: string): void {
    if (!this.take(userId).isAllowed) AppError.tooManyRequests()
  }

  clear(): void {
    this.windows.clear()
  }
}
