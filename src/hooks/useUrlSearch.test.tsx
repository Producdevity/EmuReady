import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UrlProvider } from '@/test/navigation'
import { useUrlParams } from './useUrlParams'
import { useUrlSearch } from './useUrlSearch'

vi.mock('next/navigation', () => import('@/test/navigation'))

function openPage(search: string, debounceMs?: number) {
  window.history.replaceState(null, '', `/games${search}`)
  return renderHook(
    () => {
      const urlParams = useUrlParams()
      const [value, setValue, applied] = useUrlSearch(urlParams, debounceMs)
      return { value, setValue, applied, changeParams: urlParams.changeParams }
    },
    { wrapper: UrlProvider },
  )
}

describe('URL search updates', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('applies the search after the pause, keeps other filters and returns to the first page', () => {
    const { result } = openPage('?search=Zelda&systemId=switch&page=3')
    act(() => result.current.setValue('Dark'))
    act(() => vi.advanceTimersByTime(299))
    expect(window.location.search).toBe('?search=Zelda&systemId=switch&page=3')
    expect(result.current).toMatchObject({ value: 'Dark', applied: 'Zelda' })

    act(() => vi.advanceTimersByTime(1))
    expect(window.location.search).toBe('?search=Dark&systemId=switch')
    expect(result.current).toMatchObject({ value: 'Dark', applied: 'Dark' })
  })

  it('keeps typing that continues after an earlier search was applied', () => {
    const { result } = openPage('?search=Zelda')
    act(() => result.current.setValue('Dark'))
    act(() => vi.advanceTimersByTime(300))
    act(() => result.current.setValue('Dark Souls'))
    act(() => vi.advanceTimersByTime(299))
    expect(result.current).toMatchObject({ value: 'Dark Souls', applied: 'Dark' })

    act(() => vi.advanceTimersByTime(1))
    expect(window.location.search).toBe('?search=Dark+Souls')
  })

  it.each([0, 300])('keeps the page when only spaces were added (%ims)', (delay) => {
    const { result } = openPage('?search=Zelda&page=3', delay)
    act(() => result.current.setValue('  Zelda  '))
    act(() => vi.advanceTimersByTime(delay))

    expect(result.current.value).toBe('  Zelda  ')
    expect(window.location.search).toBe('?search=Zelda&page=3')
  })

  it('removes an emptied search from the address', () => {
    const { result } = openPage('?search=Zelda')
    act(() => result.current.setValue('   '))
    act(() => vi.advanceTimersByTime(300))

    expect(window.location.href).toBe(`${window.location.origin}/games`)
    expect(result.current.value).toBe('   ')
  })

  it('keeps a filter that changed while typing', () => {
    const { result } = openPage('?systemId=switch')
    act(() => result.current.setValue('Dark'))
    act(() => result.current.changeParams((params) => params.set('systemId', 'ps2')))
    act(() => vi.advanceTimersByTime(300))

    expect(window.location.search).toBe('?systemId=ps2&search=Dark')
    expect(result.current.value).toBe('Dark')
  })

  it('drops unfinished typing when another search is opened', () => {
    const { result } = openPage('?search=Zelda')
    act(() => result.current.setValue('Dark'))
    act(() => window.history.replaceState(null, '', '/games?search=Mario'))
    act(() => vi.advanceTimersByTime(300))

    expect(result.current).toMatchObject({ value: 'Mario', applied: 'Mario' })
    expect(window.location.search).toBe('?search=Mario')
  })

  it('cancels a pending search when the page closes', () => {
    const { result, unmount } = openPage('?search=Zelda')
    act(() => result.current.setValue('Dark'))
    unmount()
    act(() => vi.advanceTimersByTime(300))

    expect(window.location.search).toBe('?search=Zelda')
  })
})
