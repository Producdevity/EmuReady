import type { ExhaustiveDataCollection } from '@sentry/nextjs'

const IDENTIFYING_HEADER_SNIPPETS = ['forwarded', 'client-ip', 'connecting-ip', 'real-ip', '-user']

/**
 * What `sendDefaultPii: false` collected before SDK 11 removed it. `satisfies` makes a new SDK
 * category fail the type check, so it is decided on before anything is collected.
 */
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: IDENTIFYING_HEADER_SNIPPETS },
    response: { deny: IDENTIFYING_HEADER_SNIPPETS },
  },
  httpBodies: [],
  urlQueryParams: true,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 7,
} satisfies ExhaustiveDataCollection
