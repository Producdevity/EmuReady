import { NextFetchEvent } from 'next/dist/server/web/spec-extension/fetch-event'
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@clerk/nextjs/server', () => ({
  createRouteMatcher: () => () => false,
  clerkMiddleware:
    (handler: (auth: { protect: () => Promise<void> }, req: NextRequest) => Promise<unknown>) =>
    (req: NextRequest) =>
      handler({ protect: vi.fn(async () => undefined) }, req),
}))

async function loadProxy() {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production')
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('PLAYWRIGHT_TEST', '')
  vi.stubEnv('NEXT_PUBLIC_ALLOWED_ORIGINS', 'https://emuready.com')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://emuready.com')

  return import('./proxy')
}

function createMobileTRPCRequest(headers: HeadersInit = {}, method = 'GET') {
  return new NextRequest('https://emuready.com/api/mobile/trpc/games.get', {
    method,
    headers,
  })
}

async function callProxy(headers: HeadersInit = {}, method = 'GET') {
  const { proxy } = await loadProxy()
  const request = createMobileTRPCRequest(headers, method)
  return proxy(
    request,
    new NextFetchEvent({ request, page: request.nextUrl.pathname, context: undefined }),
  )
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('proxy mobile tRPC origin handling', () => {
  it('allows native mobile tRPC requests without browser origin metadata', async () => {
    const response = await callProxy()

    expect(response.status).toBe(200)
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('rejects mobile tRPC requests that include an untrusted browser origin', async () => {
    const response = await callProxy({ origin: 'https://attacker.example' })

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({
      error: 'Access denied. Invalid origin.',
    })
  })

  it('lets mobile CORS preflight reach the route handler', async () => {
    const response = await callProxy({ origin: 'https://attacker.example' }, 'OPTIONS')

    expect(response.status).toBe(200)
  })
})
