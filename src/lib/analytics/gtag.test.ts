import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'

vi.mock('@/lib/env', () => ({ env: { ENABLE_ANALYTICS: true, GA_ID: 'G-TEST' } }))

const storage = new Map<string, string>()

function setAnalyticsChoice(analytics: boolean) {
  storage.set(storageKeys.cookies.consent, 'true')
  storage.set(
    storageKeys.cookies.preferences,
    JSON.stringify({ necessary: true, analytics, performance: false }),
  )
}

function googleTagScripts() {
  return document.head.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]')
}

async function loadModule() {
  vi.resetModules()
  return import('./gtag')
}

describe('gtag (basic Consent Mode)', () => {
  const queue = vi.fn()

  beforeEach(() => {
    storage.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
    window.gtag = queue
  })

  afterEach(() => {
    queue.mockReset()
    delete window.gtag
    vi.unstubAllGlobals()
    for (const script of googleTagScripts()) script.remove()
    Reflect.deleteProperty(window, 'ga-disable-G-TEST')
  })

  it('loads nothing and sends nothing before the visitor chooses', async () => {
    const analytics = await loadModule()

    analytics.gtag('event', 'search', { search_location: 'games' })

    expect(queue).not.toHaveBeenCalled()
    expect(googleTagScripts()).toHaveLength(0)
  })

  it('loads nothing and sends nothing after analytics cookies are declined', async () => {
    setAnalyticsChoice(false)
    const analytics = await loadModule()

    analytics.gtag('event', 'search', { search_location: 'games' })

    expect(queue).not.toHaveBeenCalled()
    expect(googleTagScripts()).toHaveLength(0)
  })

  it('loads the tag once after opt-in, with ads denied and before the first event', async () => {
    setAnalyticsChoice(true)
    const analytics = await loadModule()

    analytics.gtag('event', 'search', { search_location: 'games' })
    analytics.gtag('event', 'search', { search_location: 'navbar' })

    expect(googleTagScripts()).toHaveLength(1)
    expect(queue.mock.calls.map((call) => call[0])).toEqual([
      'consent',
      'js',
      'set',
      'config',
      'event',
      'event',
    ])
    expect(queue.mock.calls[0]).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ])
    expect(queue.mock.calls[2]).toEqual([
      'set',
      expect.objectContaining({ page_location: `${window.location.origin}/` }),
    ])
    expect(queue.mock.calls[3]).toEqual(['config', 'G-TEST', { send_page_view: false }])
  })

  it('stops sending, disables the tag and removes stored data after an opt-out', async () => {
    setAnalyticsChoice(true)
    storage.set(storageKeys.analytics.trackedSessionId, 'sess_1')
    const analytics = await loadModule()
    analytics.gtag('event', 'search', { search_location: 'games' })
    document.cookie = '_ga=GA1.1.123; path=/'
    document.cookie = '_ga_TEST=GS1.1.456; path=/'
    document.cookie = 'theme=dark; path=/'

    setAnalyticsChoice(false)
    analytics.revokeAnalytics()
    queue.mockClear()
    analytics.gtag('event', 'search', { search_location: 'navbar' })

    expect(queue).not.toHaveBeenCalled()
    expect(Reflect.get(window, 'ga-disable-G-TEST')).toBe(true)
    expect(document.cookie).not.toContain('_ga')
    expect(document.cookie).toContain('theme=dark')
    expect(storage.has(storageKeys.analytics.trackedSessionId)).toBe(false)
  })

  it('resumes after a renewed opt-in without loading the tag twice', async () => {
    setAnalyticsChoice(true)
    const analytics = await loadModule()
    analytics.gtag('event', 'search', { search_location: 'games' })
    setAnalyticsChoice(false)
    analytics.revokeAnalytics()
    queue.mockClear()

    setAnalyticsChoice(true)
    analytics.gtag('event', 'search', { search_location: 'navbar' })

    expect(googleTagScripts()).toHaveLength(1)
    expect(Reflect.get(window, 'ga-disable-G-TEST')).toBe(false)
    expect(queue.mock.calls).toEqual([
      ['consent', 'update', { analytics_storage: 'granted' }],
      ['event', 'search', { search_location: 'navbar' }],
    ])
  })
})
