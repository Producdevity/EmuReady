import { NextResponse, type NextRequest } from 'next/server'
import { getClientIdentifier } from '@/lib/client-identifier'
import { ERROR_HTTP_STATUS } from '@/lib/errors'
import { TRPC_PRIVATE_CACHE_CONTROL } from '@/server/api/trpc-cache'
import { getLimitHeaders } from './limit-headers'
import { shouldLogRefusal } from './request-limits'
import { type RequestRefusedError } from './request-refused-error'

interface RefusalOptions {
  body?: object
  headers?: Record<string, string>
}

export function refuseRequest(
  request: NextRequest,
  error: RequestRefusedError,
  options: RefusalOptions = {},
): NextResponse {
  const clientIdentifier = getClientIdentifier(request.headers)
  if (shouldLogRefusal(clientIdentifier)) {
    console.warn(
      `Rate limit exceeded for client: ${clientIdentifier}, path: ${request.nextUrl.pathname}`,
    )
  }
  return NextResponse.json(options.body ?? { error: error.message }, {
    status: ERROR_HTTP_STATUS.TOO_MANY_REQUESTS,
    headers: {
      ...options.headers,
      ...getLimitHeaders(error.decision),
      'Cache-Control': TRPC_PRIVATE_CACHE_CONTROL,
    },
  })
}
