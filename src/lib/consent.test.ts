import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { readStoredCookiePreferences } from './consent'

function stubLocalStorage() {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    clear: () => storage.clear(),
  })
}

function store(consent: unknown, preferences: unknown) {
  localStorage.setItem(storageKeys.cookies.consent, JSON.stringify(consent))
  localStorage.setItem(storageKeys.cookies.preferences, JSON.stringify(preferences))
}

describe('readStoredCookiePreferences', () => {
  beforeEach(stubLocalStorage)
  afterEach(() => vi.unstubAllGlobals())

  it('returns null before the visitor has chosen', () => {
    expect(readStoredCookiePreferences()).toBeNull()
  })

  it('returns the stored choice after consent', () => {
    store(true, { necessary: true, analytics: true, performance: false })

    expect(readStoredCookiePreferences()).toEqual({
      necessary: true,
      analytics: true,
      performance: false,
    })
  })

  it('ignores preferences without the consent flag', () => {
    store(false, { necessary: true, analytics: true, performance: true })

    expect(readStoredCookiePreferences()).toBeNull()
  })

  it('returns null for malformed storage', () => {
    localStorage.setItem(storageKeys.cookies.consent, 'not json')

    expect(readStoredCookiePreferences()).toBeNull()
  })
})
