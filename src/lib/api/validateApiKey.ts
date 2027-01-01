import { findApiKey } from '@/features/api-access/request-limits/server/find-api-key'
import { RequestRefusedError } from '@/features/api-access/request-limits/server/request-refused-error'
import { getClientIdentifier } from '@/lib/client-identifier'
import { AppError, ResourceError } from '@/lib/errors'
import { prisma } from '@/server/db'
import { createApiAccessService } from '@/server/services/api-access.service'
import { type LimitDecision } from '@/server/utils/request-limit'
import type { NextRequest } from 'next/server'

function extractApiKeyFromRequest(request: NextRequest): string | null {
  const xApiKey = request.headers.get('x-api-key')
  if (xApiKey) return xApiKey.trim()

  const authorization = request.headers.get('authorization')
  if (authorization && authorization.startsWith('ApiKey ')) {
    return authorization.slice('ApiKey '.length).trim()
  }

  return null
}

/** Null when the key has no quota of its own. Throws a RequestRefusedError over the limit. */
export async function validateAndConsumeApiKey(
  request: NextRequest,
): Promise<LimitDecision | null> {
  const rawKey = extractApiKeyFromRequest(request)

  if (!rawKey) {
    throw AppError.unauthorized(
      'API key required. Provide via x-api-key header or Authorization: ApiKey header',
    )
  }

  const validatedKey = await findApiKey(rawKey, getClientIdentifier(request.headers))

  if (!validatedKey) throw ResourceError.apiKey.invalid()

  const usage = await createApiAccessService(prisma).consumeRequest(validatedKey)
  if (usage && !usage.isAllowed) throw new RequestRefusedError(usage)
  return usage
}
