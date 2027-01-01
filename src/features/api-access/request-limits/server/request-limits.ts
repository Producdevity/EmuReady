import { env } from '@/lib/env'
import { type LimitDecision, RequestLimit } from '@/server/utils/request-limit'
import { ms } from '@/utils/time'
import { RequestRefusedError } from './request-refused-error'

const REQUEST_WINDOW_MS = ms.minutes(3)
const ANONYMOUS_REQUESTS = 100
/** The app sends most queries on their own: fast browsing takes 260 requests, 690 in old versions. */
const SIGNED_IN_REQUESTS = 1_000
const FAILED_CREDENTIAL_CHECKS = 100
const LOGGED_REFUSALS = 1
const AUTOMATED_TEST_REQUESTS = 10_000
const LOCAL_CLIENTS = new Set(['::1', '127.0.0.1', 'localhost', 'unknown'])

const createLimit = (max: number) =>
  new RequestLimit({
    max: env.IS_AUTOMATED_TEST ? AUTOMATED_TEST_REQUESTS : max,
    windowMs: REQUEST_WINDOW_MS,
  })

const createRequestLimits = () => ({
  anonymous: createLimit(ANONYMOUS_REQUESTS),
  signedIn: createLimit(SIGNED_IN_REQUESTS),
  failedCredentialChecks: createLimit(FAILED_CREDENTIAL_CHECKS),
  refusalLogs: createLimit(LOGGED_REFUSALS),
})

declare global {
  var sharedRequestLimits: ReturnType<typeof createRequestLimits> | undefined
}

// Production server bundles can evaluate this module independently in the same process.
// TODO(EMU-59): rate-limit at Cloudflare before traffic reaches Next.
const limits = (globalThis.sharedRequestLimits ??= createRequestLimits())

function isExempt(clientIdentifier: string): boolean {
  if (process.env.DISABLE_RATE_LIMIT === 'true') return true
  const isLocal = env.IS_AUTOMATED_TEST || env.APP_ENV === 'local' || env.IS_DEVELOPMENT_BUILD
  return isLocal && LOCAL_CLIENTS.has(clientIdentifier)
}

function takeOrRefuse(limit: RequestLimit, id: string, clientIdentifier: string): LimitDecision {
  const decision = limit.take(id)
  if (decision.isAllowed || isExempt(clientIdentifier)) return { ...decision, isAllowed: true }
  throw new RequestRefusedError(decision)
}

/** `verifiedUserId` must come from a checked session, never from the request itself. */
export function countRequest(
  clientIdentifier: string,
  verifiedUserId: string | null,
): LimitDecision {
  return verifiedUserId
    ? takeOrRefuse(limits.signedIn, verifiedUserId, clientIdentifier)
    : takeOrRefuse(limits.anonymous, clientIdentifier, clientIdentifier)
}

/** Counts the check as failed until the returned function is called. */
export function startCredentialCheck(clientIdentifier: string): () => void {
  takeOrRefuse(limits.failedCredentialChecks, clientIdentifier, clientIdentifier)
  return limits.failedCredentialChecks.prepareGiveBack(clientIdentifier)
}

export const shouldLogRefusal = (clientIdentifier: string) =>
  limits.refusalLogs.take(clientIdentifier).isAllowed
