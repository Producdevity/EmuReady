import { verifyToken } from '@clerk/backend'
import { type AuthorizedKey } from '@/features/api-access/request-limits/server/api-key-cache'
import { findApiKey } from '@/features/api-access/request-limits/server/find-api-key'
import {
  countRequest,
  startCredentialCheck,
} from '@/features/api-access/request-limits/server/request-limits'
import { getClientIdentifier } from '@/lib/client-identifier'
import { hasOwnQuota } from '@/server/services/api-access.service'
import { type LimitDecision } from '@/server/utils/request-limit'
import { ms } from '@/utils/time'

const API_KEY_SCHEME = 'ApiKey '
const BEARER_SCHEME = 'Bearer '
const CLOCK_SKEW_MS = ms.minutes(1)

export interface MobileClient {
  clerkUserId: string | null
  apiKey: AuthorizedKey | null
  hasInvalidAuthorization: boolean
}

function readAuthorization(headers: Headers, scheme: string): string | null {
  const authorization = headers.get('authorization')
  return authorization?.startsWith(scheme) ? authorization.slice(scheme.length).trim() : null
}

async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const secretKey = process.env.CLERK_SECRET_KEY

    if (process.env.NODE_ENV === 'production' && secretKey?.startsWith('sk_test_')) {
      console.warn('Warning: Using test secret key in production environment')
    }

    const payload = await verifyToken(token, {
      secretKey,
      skipJwksCache: false,
      clockSkewInMs: CLOCK_SKEW_MS,
    })

    return payload.sub
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('Mobile JWT token verification failed:', error)
    }

    if (process.env.NODE_ENV === 'production' && error instanceof Error) {
      console.error('Mobile auth error:', error.message)
      if (error.message.includes('signature')) {
        console.error(
          'Token signature mismatch - check if CLERK_SECRET_KEY matches the token environment (live vs test)',
        )
      }
    }
  }

  return null
}

async function findClerkUserId(headers: Headers, clientIdentifier: string): Promise<string | null> {
  const token = readAuthorization(headers, BEARER_SCHEME)
  if (!token) return null

  const giveBackCheck = startCredentialCheck(clientIdentifier)
  const clerkUserId = await verifySessionToken(token)
  if (clerkUserId) giveBackCheck()
  return clerkUserId
}

async function identifyMobileClient(
  headers: Headers,
  clientIdentifier: string,
): Promise<MobileClient> {
  const headerKey = headers.get('x-api-key')?.trim()
  const authorizationKey = headerKey ? null : readAuthorization(headers, API_KEY_SCHEME)
  const rawKey = headerKey || authorizationKey
  const apiKey = rawKey ? await findApiKey(rawKey, clientIdentifier) : null

  return {
    clerkUserId: await findClerkUserId(headers, clientIdentifier),
    apiKey,
    // Installed EmuReadyApp builds send a stale x-api-key next to Bearer auth, so only an unknown key
    // in the Authorization header is an error. Remove once the minimum supported app version no
    // longer sends it.
    hasInvalidAuthorization: Boolean(authorizationKey) && !apiKey,
  }
}

/** Throws a RequestRefusedError over the limit. A key with its own quota is counted later. */
export async function admitMobileRequest(
  headers: Headers,
): Promise<{ client: MobileClient; limit: LimitDecision | null }> {
  const clientIdentifier = getClientIdentifier(headers)
  const client = await identifyMobileClient(headers, clientIdentifier)
  const limit =
    client.apiKey && hasOwnQuota(client.apiKey)
      ? null
      : countRequest(clientIdentifier, client.clerkUserId)
  return { client, limit }
}
