import { createHash } from 'node:crypto'
import { parseApiKey } from '@/lib/security/apiKey'
import { prisma } from '@/server/db'
import { createApiAccessService } from '@/server/services/api-access.service'
import { apiKeyCache, type AuthorizedKey } from './api-key-cache'
import { startCredentialCheck } from './request-limits'

async function authorize(rawKey: string): Promise<AuthorizedKey | null> {
  const key = await createApiAccessService(prisma).authorize(rawKey)
  if (!key) return null
  const { id, isSystemKey, burstQuota, weeklyQuota, monthlyQuota, expiresAt } = key
  return { id, isSystemKey, burstQuota, weeklyQuota, monthlyQuota, expiresAt }
}

function startLookup(cacheKey: string, rawKey: string, clientIdentifier: string) {
  const giveBackCheck = startCredentialCheck(clientIdentifier)
  const lookup = authorize(rawKey)
  apiKeyCache.lookups.set(cacheKey, lookup)
  lookup.then(
    (key) => {
      if (key) giveBackCheck()
    },
    () => {
      giveBackCheck()
      if (apiKeyCache.lookups.peek(cacheKey) === lookup) apiKeyCache.lookups.delete(cacheKey)
    },
  )
  return lookup
}

/** Throws a RequestRefusedError when the client sent too many credentials that do not work. */
export async function findApiKey(
  rawKey: string,
  clientIdentifier: string,
): Promise<AuthorizedKey | null> {
  if (!parseApiKey(rawKey)) return null

  const cacheKey = createHash('sha256').update(rawKey).digest('base64')
  const key = await (apiKeyCache.lookups.get(cacheKey) ??
    startLookup(cacheKey, rawKey, clientIdentifier))
  const isExpired = key?.expiresAt && key.expiresAt <= new Date()
  return isExpired ? null : key
}
