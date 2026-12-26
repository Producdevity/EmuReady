import { renderHook, act } from '@testing-library/react'
import { useState } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { trackEvent } from '@/lib/analytics'
import { useCommunitySupportBanner } from './useCommunitySupportBanner'

let mockLocalDismissed = false
const mockSetLocalDismissed = vi.fn()
let mockIsHydrated = true

vi.mock('@/data/storageKeys', () => ({
  default: {
    popups: {
      supportBannerDismissed: '@EmuReady_support_banner_dismissed',
    },
  },
}))

function useLocalStorageMock() {
  const [dismissed, setDismissed] = useState(mockLocalDismissed)
  function setValue(value: boolean) {
    mockSetLocalDismissed(value)
    setDismissed(value)
  }
  return [dismissed, setValue, mockIsHydrated] as const
}

vi.mock('@/hooks/useLocalStorage', () => ({
  useLocalStorage: vi.fn(useLocalStorageMock),
}))

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))

describe('useCommunitySupportBanner', () => {
  beforeEach(() => {
    mockLocalDismissed = false
    mockIsHydrated = true
    vi.clearAllMocks()
  })

  it('should be visible when not dismissed and hydrated', () => {
    const { result } = renderHook(() => useCommunitySupportBanner('home'))

    expect(result.current.isVisible).toBe(true)
  })

  it('should not be visible when locally dismissed', () => {
    mockLocalDismissed = true

    const { result } = renderHook(() => useCommunitySupportBanner('home'))

    expect(result.current.isVisible).toBe(false)
  })

  it('is part of the page from the server, and counts as seen after hydration', () => {
    mockIsHydrated = false

    const { result } = renderHook(() => useCommunitySupportBanner('home'))

    expect(result.current.isVisible).toBe(true)
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('sends support_banner_view on mount when visible', () => {
    renderHook(() => useCommunitySupportBanner('home'))

    expect(trackEvent).toHaveBeenCalledWith('support_banner_view', { variant: 'home' })
  })

  it('does not send support_banner_view when dismissed', () => {
    mockLocalDismissed = true
    renderHook(() => useCommunitySupportBanner('home'))

    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('should set localStorage on dismiss', () => {
    const { result } = renderHook(() => useCommunitySupportBanner('list'))

    act(() => {
      result.current.dismiss()
    })

    expect(mockSetLocalDismissed).toHaveBeenCalledWith(true)
  })

  it('sends support_banner_dismiss on dismiss', () => {
    const { result } = renderHook(() => useCommunitySupportBanner('list'))

    act(() => {
      result.current.dismiss()
    })

    expect(trackEvent).toHaveBeenCalledWith('support_banner_dismiss', { variant: 'list' })
  })

  it('sends support_banner_click on CTA click', () => {
    const { result } = renderHook(() => useCommunitySupportBanner('home'))

    act(() => {
      result.current.handleCTAClick()
    })

    expect(trackEvent).toHaveBeenCalledWith('support_banner_click', { variant: 'home' })
  })

  it('should hide after dismiss is called', () => {
    const { result } = renderHook(() => useCommunitySupportBanner('home'))

    expect(result.current.isVisible).toBe(true)

    act(() => {
      result.current.dismiss()
    })

    expect(result.current.isVisible).toBe(false)
  })
})
