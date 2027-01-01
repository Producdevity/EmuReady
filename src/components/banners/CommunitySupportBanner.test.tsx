import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { trackEvent } from '@/lib/analytics'
import CommunitySupportBanner from './CommunitySupportBanner'

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/env', () => ({ env: { PATREON_URL: 'https://www.patreon.com/Producdevity' } }))

describe('CommunitySupportBanner', () => {
  beforeEach(() => localStorage.clear())

  it('is part of the page from the server, and counts as seen only in the browser', () => {
    expect(renderToString(<CommunitySupportBanner variant="home" />)).toContain('Support Us')
    expect(trackEvent).not.toHaveBeenCalled()

    render(<CommunitySupportBanner variant="home" />)
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('support_banner_view', { variant: 'home' })
  })

  it('leads to Patreon and counts the click', () => {
    render(<CommunitySupportBanner variant="list" />)

    const link = screen.getByRole('link', { name: 'Support Us' })
    expect(link).toHaveAttribute('href', 'https://www.patreon.com/Producdevity')
    fireEvent.click(link)

    expect(trackEvent).toHaveBeenCalledWith('support_banner_click', { variant: 'list' })
  })

  it('stays away once it is dismissed', () => {
    const view = render(<CommunitySupportBanner variant="detail" />)

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss community support banner' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(trackEvent).toHaveBeenCalledWith('support_banner_dismiss', { variant: 'detail' })
    expect(localStorage.getItem(storageKeys.popups.supportBannerDismissed)).toBe('true')

    view.unmount()
    vi.mocked(trackEvent).mockClear()
    render(<CommunitySupportBanner variant="detail" />)
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(trackEvent).not.toHaveBeenCalled()
  })
})
