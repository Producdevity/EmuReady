import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { updatePerformanceMonitoringConsent } from '@/lib/monitoring'
import ConsentSync from './ConsentSync'

vi.mock('@/lib/monitoring', () => ({ updatePerformanceMonitoringConsent: vi.fn() }))

const storage = new Map<string, string>()

function saveChoice(accepted: boolean) {
  storage.set(storageKeys.cookies.consent, 'true')
  storage.set(
    storageKeys.cookies.preferences,
    JSON.stringify({ necessary: true, analytics: accepted, performance: accepted }),
  )
}

function expireAnalyticsCookies() {
  document.cookie = '_ga=; Max-Age=0; path=/'
  document.cookie = '_ga_TEST=; Max-Age=0; path=/'
}

describe('ConsentSync', () => {
  beforeEach(() => {
    storage.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      removeItem: (key: string) => storage.delete(key),
    })
    document.cookie = '_ga=GA1.1.123; path=/'
    document.cookie = '_ga_TEST=GS1.1.456; path=/'
  })

  afterEach(() => {
    cleanup()
    expireAnalyticsCookies()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('deletes old analytics cookies on load when the visitor never chose', () => {
    render(<ConsentSync />)

    expect(document.cookie).not.toContain('_ga')
    expect(updatePerformanceMonitoringConsent).toHaveBeenLastCalledWith(false)
  })

  it('deletes old analytics cookies on load when the visitor declined', () => {
    saveChoice(false)

    render(<ConsentSync />)

    expect(document.cookie).not.toContain('_ga')
  })

  it('keeps analytics cookies on load when the visitor accepted', () => {
    saveChoice(true)

    render(<ConsentSync />)

    expect(document.cookie).toContain('_ga=')
    expect(updatePerformanceMonitoringConsent).toHaveBeenLastCalledWith(true)
  })

  it.each([
    [
      'another tab',
      () => new StorageEvent('storage', { key: storageKeys.cookies.preferences, newValue: null }),
    ],
    ['cleared site data', () => new StorageEvent('storage', { key: null })],
    ['a page restored from the back/forward cache', () => new Event('pageshow')],
  ])('applies a withdrawal from %s', (_source, createEvent) => {
    saveChoice(true)
    render(<ConsentSync />)

    saveChoice(false)
    act(() => void window.dispatchEvent(createEvent()))

    expect(document.cookie).not.toContain('_ga')
    expect(updatePerformanceMonitoringConsent).toHaveBeenLastCalledWith(false)
  })
})
