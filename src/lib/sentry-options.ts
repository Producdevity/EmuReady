import { env } from '@/lib/env'
import type { ExhaustiveDataCollection } from '@sentry/nextjs'

const IDENTIFYING_HEADER_SNIPPETS = ['forwarded', 'client-ip', 'connecting-ip', 'real-ip', '-user']

export const TRACES_SAMPLE_RATE = 0.1

/**
 * Shared by the browser and the server. Query strings and fragments hold search text and API input,
 * and the Referer header carries the previous page's query. `satisfies` makes a new SDK data
 * category fail the type check, so it is decided on before anything is collected.
 */
export const SENTRY_OPTIONS = {
  dsn: 'https://85ca585e45005d8786e361c3456518bf@o74828.ingest.us.sentry.io/4509717207318529',
  environment: env.APP_ENV,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: {
      request: { deny: [...IDENTIFYING_HEADER_SNIPPETS, 'referer'] },
      response: { deny: IDENTIFYING_HEADER_SNIPPETS },
    },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 7,
  } satisfies ExhaustiveDataCollection,
}
