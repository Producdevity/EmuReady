import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'

const sentry = vi.hoisted(() => ({
  captureRouterTransitionStart: vi.fn(),
  init: vi.fn(),
  replayIntegration: vi.fn(() => ({ name: 'replay' })),
  thirdPartyErrorFilterIntegration: vi.fn(() => ({ name: 'ThirdPartyErrorsFilter' })),
}))

vi.mock('@sentry/nextjs', () => sentry)

function stubLocalStorage() {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    clear: () => storage.clear(),
  })
}

async function loadInstrumentationClient(overrides: Record<string, string>) {
  vi.resetModules()
  vi.unstubAllEnvs()

  for (const [key, value] of Object.entries(overrides)) {
    vi.stubEnv(key, value)
  }

  return import('./instrumentation-client')
}

interface InitOptions {
  integrations: (defaults: { name: string }[]) => { name: string }[]
  tracesSampler: () => number
}

function initOptions() {
  return sentry.init.mock.calls[0]?.[0] as InitOptions
}

beforeEach(stubLocalStorage)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.clearAllMocks()
})

describe('instrumentation-client', () => {
  it('does not initialize Sentry when the Sentry flag is disabled', async () => {
    await loadInstrumentationClient({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'production',
      NEXT_PUBLIC_ENABLE_SENTRY: 'false',
    })

    expect(sentry.init).not.toHaveBeenCalled()
    expect(sentry.replayIntegration).not.toHaveBeenCalled()
  })

  it('initializes error reporting without replay or tracing before performance consent', async () => {
    await loadInstrumentationClient({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'production',
      NEXT_PUBLIC_ENABLE_SENTRY: 'true',
    })

    expect(sentry.replayIntegration).not.toHaveBeenCalled()
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: expect.stringContaining('ingest.us.sentry.io'),
        integrations: expect.any(Function),
      }),
    )
    const options = initOptions()
    expect(options.integrations([{ name: 'BrowserSession' }])).toEqual([
      { name: 'ThirdPartyErrorsFilter' },
    ])
    expect(options.tracesSampler()).toBe(0)
  })

  it('leaves URL queries and personal data to the SDK', async () => {
    await loadInstrumentationClient({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'production',
      NEXT_PUBLIC_ENABLE_SENTRY: 'true',
    })

    const options = initOptions()
    expect(options).not.toHaveProperty('traceLifecycle')
    expect(options).not.toHaveProperty('sendDefaultPii')
    expect(options).not.toHaveProperty('beforeSend')
    expect(options).not.toHaveProperty('beforeBreadcrumb')
    expect(options).not.toHaveProperty('beforeSendSpan')
    expect(options).toHaveProperty('dataCollection.urlQueryParams', false)
    expect(options).toHaveProperty('dataCollection.userInfo', false)
    expect(options).toHaveProperty('dataCollection.cookies', false)
    expect(options).toHaveProperty('dataCollection.httpBodies', [])
  })

  it('adds replay and samples traces once performance cookies are accepted', async () => {
    localStorage.setItem(storageKeys.cookies.consent, JSON.stringify(true))
    localStorage.setItem(
      storageKeys.cookies.preferences,
      JSON.stringify({ necessary: true, analytics: false, performance: true }),
    )

    await loadInstrumentationClient({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_ENV: 'production',
      NEXT_PUBLIC_ENABLE_SENTRY: 'true',
    })

    const options = initOptions()
    expect(options.integrations([])).toEqual([
      { name: 'ThirdPartyErrorsFilter' },
      { name: 'replay' },
    ])
    expect(options.tracesSampler()).toBe(0.1)
  })
})
