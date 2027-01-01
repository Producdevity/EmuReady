import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { connection, type NextRequest, NextResponse } from 'next/server'
import { addLimitHeaders } from '@/features/api-access/request-limits/server/limit-headers'
import { refuseRequest } from '@/features/api-access/request-limits/server/refuse-request'
import { RequestRefusedError } from '@/features/api-access/request-limits/server/request-refused-error'
import { getCORSHeaders } from '@/lib/cors'
import { logger } from '@/lib/logger'
import { recordTRPCCalls } from '@/server/api/client-usage'
import { admitMobileRequest } from '@/server/api/mobile-client'
import { createMobileTRPCFetchContext } from '@/server/api/mobileContext'
import { mobileRouter } from '@/server/api/routers/mobile'
import { getTRPCResponseCacheHeaders, TRPC_PRIVATE_CACHE_CONTROL } from '@/server/api/trpc-cache'
import { reportTRPCError } from '@/server/api/trpc-errors'

const ENDPOINT = '/api/mobile/trpc'

function getTRPCCorsHeaders(request: NextRequest) {
  const baseHeaders = getCORSHeaders(request)
  return {
    ...baseHeaders,
    'Access-Control-Max-Age': '86400',
  }
}

function mergeVaryHeader(existing: string | null, next: string): string {
  const values = new Set<string>()

  for (const value of [existing, next]) {
    if (!value) continue

    value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .forEach((entry) => values.add(entry))
  }

  return [...values].join(', ')
}

function setResponseHeader(response: Response, key: string, value: string) {
  if (key.toLowerCase() === 'vary') {
    response.headers.set(key, mergeVaryHeader(response.headers.get(key), value))
    return
  }

  response.headers.set(key, value)
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: getTRPCCorsHeaders(request),
  })
}

async function handler(req: NextRequest) {
  const corsHeaders = getTRPCCorsHeaders(req)

  try {
    const { client, limit } = await admitMobileRequest(req.headers)
    const response = await fetchRequestHandler({
      endpoint: ENDPOINT,
      req,
      router: mobileRouter,
      allowMethodOverride: true,
      createContext(options) {
        recordTRPCCalls({ endpoint: ENDPOINT, router: mobileRouter }, options)
        return createMobileTRPCFetchContext(options, client)
      },
      onError: (options) => reportTRPCError(options.error, options.path),
      responseMeta(opts) {
        return {
          headers: {
            ...corsHeaders,
            ...getTRPCResponseCacheHeaders({
              endpoint: 'mobile',
              method: req.method,
              type: opts.type,
              info: opts.info,
              hasErrors: opts.errors.length > 0,
              eagerGeneration: opts.eagerGeneration,
              session: opts.ctx?.session,
              apiKey: opts.ctx?.apiKey,
              headers: opts.ctx?.headers,
            }),
          },
        }
      },
    })

    Object.entries(corsHeaders).forEach(([key, value]) => {
      setResponseHeader(response, key, value)
    })
    if (limit) addLimitHeaders(response, limit)

    return response
  } catch (error) {
    if (error instanceof RequestRefusedError) {
      return refuseRequest(req, error, { headers: corsHeaders })
    }

    logger.error('[Mobile tRPC] Handler error', error)

    const errorMessage =
      process.env.NODE_ENV === 'development' && error instanceof Error
        ? error.message
        : 'An error occurred'

    return new NextResponse(
      JSON.stringify({
        error: 'Internal server error',
        message: errorMessage,
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': TRPC_PRIVATE_CACHE_CONTROL,
          ...corsHeaders,
        },
      },
    )
  }
}

async function GET(req: NextRequest) {
  await connection()
  return handler(req)
}

export { GET, handler as POST }
