import { auth } from '@clerk/nextjs/server'
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { connection, type NextRequest } from 'next/server'
import { getLimitHeaders } from '@/features/api-access/request-limits/server/limit-headers'
import { refuseRequest } from '@/features/api-access/request-limits/server/refuse-request'
import { countRequest } from '@/features/api-access/request-limits/server/request-limits'
import { RequestRefusedError } from '@/features/api-access/request-limits/server/request-refused-error'
import { getClientIdentifier } from '@/lib/client-identifier'
import { recordTRPCCalls } from '@/server/api/client-usage'
import { appRouter } from '@/server/api/root'
import { createAppRouterTRPCContext } from '@/server/api/trpc'
import { getTRPCResponseCacheHeaders } from '@/server/api/trpc-cache'
import { reportTRPCError } from '@/server/api/trpc-errors'

const ENDPOINT = '/api/trpc'

async function answer(req: NextRequest) {
  return fetchRequestHandler({
    endpoint: ENDPOINT,
    req,
    router: appRouter,
    createContext(options) {
      recordTRPCCalls({ endpoint: ENDPOINT, router: appRouter }, options)
      return createAppRouterTRPCContext(options)
    },
    onError: (options) => reportTRPCError(options.error, options.path),
    responseMeta(opts) {
      return {
        headers: getTRPCResponseCacheHeaders({
          endpoint: 'web',
          method: req.method,
          type: opts.type,
          info: opts.info,
          hasErrors: opts.errors.length > 0,
          eagerGeneration: opts.eagerGeneration,
          session: opts.ctx?.session,
          headers: opts.ctx?.headers,
        }),
      }
    },
  })
}

async function handler(req: NextRequest) {
  try {
    const { userId } = await auth()
    const limit = countRequest(getClientIdentifier(req.headers), userId)
    const response = await answer(req)
    for (const [name, value] of Object.entries(getLimitHeaders(limit))) {
      response.headers.set(name, value)
    }
    return response
  } catch (error) {
    if (error instanceof RequestRefusedError) return refuseRequest(req, error)
    throw error
  }
}

async function GET(req: NextRequest) {
  await connection()
  return handler(req)
}

export { GET, handler as POST }
