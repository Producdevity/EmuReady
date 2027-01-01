import { ERROR_MESSAGES } from '@/lib/errors'
import { type LimitDecision } from '@/server/utils/request-limit'

export class RequestRefusedError extends Error {
  constructor(readonly decision: LimitDecision) {
    super(ERROR_MESSAGES.TOO_MANY_REQUESTS)
    this.name = 'RequestRefusedError'
  }
}
