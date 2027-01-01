import { NextResponse, type NextRequest } from 'next/server'
import { getClientIdentifier } from '@/lib/client-identifier'
import { ERROR_HTTP_STATUS } from '@/lib/errors'
import { getLimitHeaders } from './limit-headers'
import { type RequestRefusedError } from './request-refused-error'

export function refuseRequest(
  request: NextRequest,
  error: RequestRefusedError,
  headers: Record<string, string> = {},
): NextResponse {
  console.warn(
    `Rate limit exceeded for client: ${getClientIdentifier(request.headers)}, path: ${request.nextUrl.pathname}`,
  )
  return NextResponse.json(
    { error: error.message },
    {
      status: ERROR_HTTP_STATUS.TOO_MANY_REQUESTS,
      headers: {
        ...headers,
        ...getLimitHeaders(error.decision),
        'Cache-Control': 'private, no-store',
      },
    },
  )
}
