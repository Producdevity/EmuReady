import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gtag } from '@/lib/analytics/gtag'
import { useSearchTracking } from './useSearchTracking'

vi.mock('@/lib/analytics/gtag', () => ({ gtag: vi.fn() }))

describe('useSearchTracking', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(gtag).mockClear()
  })

  afterEach(() => vi.useRealTimers())

  it('sends one search after typing pauses', () => {
    const { result } = renderHook(() => useSearchTracking('games'))

    act(() => {
      result.current('ze')
      result.current('zel')
      result.current('zelda ')
      vi.advanceTimersByTime(1500)
    })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'search', {
      search_term: 'zelda',
      search_location: 'games',
    })
  })

  it('ignores terms shorter than two characters', () => {
    const { result } = renderHook(() => useSearchTracking('games'))

    act(() => {
      result.current('z')
      vi.advanceTimersByTime(1500)
    })

    expect(gtag).not.toHaveBeenCalled()
  })

  it('does not repeat the last tracked term', () => {
    const { result } = renderHook(() => useSearchTracking('pc_reports'))

    act(() => {
      result.current('dolphin')
      vi.advanceTimersByTime(1500)
      result.current('dolphin')
      vi.advanceTimersByTime(1500)
    })

    expect(gtag).toHaveBeenCalledTimes(1)
  })

  it('cancels a pending search on unmount', () => {
    const { result, unmount } = renderHook(() => useSearchTracking('games'))

    act(() => result.current('mario'))
    unmount()
    act(() => {
      vi.advanceTimersByTime(1500)
    })

    expect(gtag).not.toHaveBeenCalled()
  })
})
