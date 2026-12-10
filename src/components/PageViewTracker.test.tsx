import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent'
import { trackPageView } from '@/lib/analytics'
import PageViewTracker from './PageViewTracker'

vi.mock('next/navigation', () => ({ usePathname: () => '/listings' }))
vi.mock('@/hooks/useAnalyticsConsent', () => ({ useAnalyticsConsent: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ trackPageView: vi.fn() }))

describe('PageViewTracker', () => {
  afterEach(() => vi.clearAllMocks())

  it('sends nothing without analytics consent', () => {
    vi.mocked(useAnalyticsConsent).mockReturnValue(false)

    render(<PageViewTracker />)

    expect(trackPageView).not.toHaveBeenCalled()
  })

  it('sends the current page once when consent is given', () => {
    vi.mocked(useAnalyticsConsent).mockReturnValue(false)
    const view = render(<PageViewTracker />)

    vi.mocked(useAnalyticsConsent).mockReturnValue(true)
    view.rerender(<PageViewTracker />)
    view.rerender(<PageViewTracker />)

    expect(trackPageView).toHaveBeenCalledOnce()
  })
})
