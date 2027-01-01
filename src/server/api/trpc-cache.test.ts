import { expect, it } from 'vitest'
import {
  getTRPCResponseCacheHeaders,
  TRPC_PRIVATE_CACHE_CONTROL,
  TRPC_PUBLIC_LOOKUP_CACHE_CONTROL,
} from './trpc-cache'

type CacheInput = Parameters<typeof getTRPCResponseCacheHeaders>[0]

const COMPATIBILITY = 'catalog.getDeviceCompatibility'

function single(path: string) {
  return { isBatchCall: false, calls: [{ path }] }
}

function cacheControl(input: Partial<CacheInput>) {
  return getTRPCResponseCacheHeaders({
    endpoint: 'mobile',
    method: 'GET',
    type: 'query',
    info: single(COMPATIBILITY),
    hasErrors: false,
    session: null,
    apiKey: null,
    headers: new Headers(),
    ...input,
  })['Cache-Control']
}

it.each<Partial<CacheInput>>([
  { endpoint: 'mobile', info: single(COMPATIBILITY) },
  { endpoint: 'web', info: single('mobile.games.batchBySteamAppIds') },
  { endpoint: 'web', info: single('devices.options') },
])('lets shared caches keep the lookup data of a visitor: %j', (input) => {
  expect(cacheControl(input)).toBe(TRPC_PUBLIC_LOOKUP_CACHE_CONTROL)
})

it.each<{ name: string; input: Partial<CacheInput> }>([
  { name: 'of a signed-in user', input: { session: { user: { id: 'user-1' } } } },
  { name: 'to an API key', input: { apiKey: { id: 'key-1' } } },
  ...['authorization', 'cookie', 'x-api-key', 'x-auth-token'].map((header) => ({
    name: `to a request with the header ${header}`,
    input: { headers: new Headers({ [header]: 'value' }) },
  })),
  { name: 'of any other procedure', input: { info: single('listings.get') } },
  {
    name: 'to a batch',
    input: {
      info: {
        isBatchCall: true,
        calls: [{ path: COMPATIBILITY }, { path: 'games.batchBySteamAppIds' }],
      },
    },
  },
  { name: 'that is not finished', input: { eagerGeneration: true } },
  { name: 'to a POST', input: { method: 'POST' } },
  { name: 'of a mutation', input: { type: 'mutation' } },
  { name: 'with an error', input: { hasErrors: true } },
])('keeps the answer $name out of shared caches', ({ input }) => {
  expect(cacheControl(input)).toBe(TRPC_PRIVATE_CACHE_CONTROL)
})
