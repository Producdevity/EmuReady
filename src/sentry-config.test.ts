import { afterEach, describe, expect, it, vi } from 'vitest'

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
}))

vi.mock('@sentry/nextjs', () => sentry)

async function loadSentryConfigs(overrides: Record<string, string>) {
  vi.resetModules()
  vi.unstubAllEnvs()

  for (const [key, value] of Object.entries(overrides)) {
    vi.stubEnv(key, value)
  }

  await import('../sentry.server.config')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.clearAllMocks()
})

describe('Sentry server config', () => {
  it.each([undefined, ''])(
    'preserves the SDK release fallback when APP_VERSION is %s',
    async (version) => {
      vi.resetModules()
      vi.stubEnv('NEXT_PUBLIC_ENABLE_SENTRY', 'true')
      vi.stubEnv('APP_VERSION', version)

      await import('../sentry.server.config')

      expect(sentry.init).toHaveBeenCalledTimes(1)
      expect(sentry.init.mock.calls[0]?.[0]).not.toHaveProperty('release')
    },
  )

  it('leaves URL queries, Referer and personal data to the SDK and strips Next.js request targets', async () => {
    await loadSentryConfigs({ NEXT_PUBLIC_ENABLE_SENTRY: 'true' })

    const options = sentry.init.mock.calls[0]?.[0]
    expect(options).not.toHaveProperty('traceLifecycle')
    expect(options).not.toHaveProperty('sendDefaultPii')
    expect(options).not.toHaveProperty('beforeSend')
    expect(options).toHaveProperty('dataCollection.urlQueryParams', false)
    expect(options.dataCollection.httpHeaders.request.deny).toContain('referer')
    expect(options).toHaveProperty('dataCollection.userInfo', false)
    expect(options).toHaveProperty('dataCollection.cookies', false)
    expect(options).toHaveProperty('dataCollection.httpBodies', [])
    expect(
      options.beforeSendSpan({
        attributes: { 'http.target': '/games?search=secret#top', 'http.method': 'GET' },
      }),
    ).toEqual({ attributes: { 'http.target': '/games', 'http.method': 'GET' } })
  })

  it('does not initialize when the Sentry flag is disabled', async () => {
    await loadSentryConfigs({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'production',
      NEXT_PUBLIC_ENABLE_SENTRY: 'false',
    })

    expect(sentry.init).not.toHaveBeenCalled()
  })

  it.each(['production', 'staging'])('labels server errors for %s', async (environment) => {
    await loadSentryConfigs({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: environment,
      NEXT_PUBLIC_ENABLE_SENTRY: 'true',
      APP_VERSION: 'test-release',
    })

    expect(sentry.init).toHaveBeenCalledTimes(1)
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: expect.stringContaining('ingest.us.sentry.io'),
        environment,
        release: 'test-release',
      }),
    )
  })

  it('uses the shared environment fallback for an invalid app environment', async () => {
    await loadSentryConfigs({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'invalid',
      NEXT_PUBLIC_ENABLE_SENTRY: 'true',
    })

    expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({ environment: 'local' }))
  })
})
