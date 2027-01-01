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
