import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { connection, type NextRequest } from 'next/server'
import { recordTRPCCalls } from '@/server/api/client-usage'
import { appRouter } from '@/server/api/root'
import { createAppRouterTRPCContext } from '@/server/api/trpc'
import { getTRPCResponseCacheHeaders } from '@/server/api/trpc-cache'
import { reportTRPCError } from '@/server/api/trpc-errors'

const ENDPOINT = '/api/trpc'

async function handler(req: NextRequest) {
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

async function GET(req: NextRequest) {
  await connection()
  return handler(req)
}

export { GET, handler as POST }
