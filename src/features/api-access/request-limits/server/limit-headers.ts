import { TRPC_PRIVATE_CACHE_CONTROL } from '@/server/api/trpc-cache'
import { type LimitDecision } from '@/server/utils/request-limit'
import { ms } from '@/utils/time'

export function getLimitHeaders(decision: LimitDecision): Record<string, string> {
  const headers = {
    'X-RateLimit-Limit': decision.max.toString(),
    'X-RateLimit-Window': decision.windowMs.toString(),
  }
  if (decision.isAllowed) return headers
  const retryAfterSeconds = Math.max(1, Math.ceil(decision.retryAfterMs / ms.seconds(1)))
  return { ...headers, 'Retry-After': retryAfterSeconds.toString() }
}

/** Leaves out an answer that a shared cache may keep, because it also goes to other clients. */
export function addLimitHeaders(response: Response, decision: LimitDecision): void {
  if (response.headers.get('Cache-Control') !== TRPC_PRIVATE_CACHE_CONTROL) return
  for (const [name, value] of Object.entries(getLimitHeaders(decision))) {
    response.headers.set(name, value)
  }
}
