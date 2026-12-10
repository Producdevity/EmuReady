import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reloadAfterCrash } from './reload-after-crash'

const reload = vi.fn()

function stubPage(page: { type: string; ageMs: number; onLine?: boolean }) {
  vi.stubGlobal('location', { reload })
  vi.stubGlobal('navigator', { onLine: page.onLine ?? true })
  vi.stubGlobal('performance', {
    getEntriesByType: () => [{ type: page.type }],
    now: () => page.ageMs,
  })
}

beforeEach(() => reload.mockReset())
afterEach(() => vi.unstubAllGlobals())

describe('reloadAfterCrash', () => {
  it('reloads a page that was opened normally', () => {
    stubPage({ type: 'navigate', ageMs: 1_000 })

    expect(reloadAfterCrash()).toBe(true)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('does not reload again when the page crashes right after a reload', () => {
    stubPage({ type: 'reload', ageMs: 1_000 })

    expect(reloadAfterCrash()).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads a tab that has been open for a while since its last reload', () => {
    stubPage({ type: 'reload', ageMs: 60 * 60 * 1000 })

    expect(reloadAfterCrash()).toBe(true)
  })

  it('keeps the page when there is no connection', () => {
    stubPage({ type: 'navigate', ageMs: 1_000, onLine: false })

    expect(reloadAfterCrash()).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
