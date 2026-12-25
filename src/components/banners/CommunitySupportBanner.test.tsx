import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import CommunitySupportBanner from './CommunitySupportBanner'

const mockDismiss = vi.fn()
const mockHandleCTAClick = vi.fn()

vi.mock('@/hooks/useCommunitySupportBanner', () => ({
  useCommunitySupportBanner: vi.fn(() => ({
    isVisible: true,
    dismiss: mockDismiss,
    handleCTAClick: mockHandleCTAClick,
  })),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: vi.fn(() => false),
}))

vi.mock('@/lib/env', () => ({
  env: {
    PATREON_URL: 'https://www.patreon.com/Producdevity',
  },
}))

describe('CommunitySupportBanner', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const { useCommunitySupportBanner } = await import('@/hooks/useCommunitySupportBanner')
    vi.mocked(useCommunitySupportBanner).mockReturnValue({
      isVisible: true,
      dismiss: mockDismiss,
      handleCTAClick: mockHandleCTAClick,
    })
  })

  it('renders CTA link pointing to Patreon', () => {
    render(<CommunitySupportBanner variant="home" />)

    const ctaLink = screen.getByRole('link')
    expect(ctaLink).toHaveAttribute('href', 'https://www.patreon.com/Producdevity')
    expect(ctaLink).toHaveAttribute('target', '_blank')
    expect(ctaLink).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('calls dismiss when dismiss button is clicked', () => {
    render(<CommunitySupportBanner variant="home" />)

    const dismissButton = screen.getByRole('button', {
      name: 'Dismiss community support banner',
    })
    fireEvent.click(dismissButton)

    expect(mockDismiss).toHaveBeenCalledOnce()
  })

  it('calls handleCTAClick when CTA link is clicked', () => {
    render(<CommunitySupportBanner variant="list" />)

    const ctaLink = screen.getByRole('link')
    fireEvent.click(ctaLink)

    expect(mockHandleCTAClick).toHaveBeenCalledOnce()
  })

  it('does not render when isVisible is false', async () => {
    const { useCommunitySupportBanner } = await import('@/hooks/useCommunitySupportBanner')
    vi.mocked(useCommunitySupportBanner).mockReturnValue({
      isVisible: false,
      dismiss: mockDismiss,
      handleCTAClick: mockHandleCTAClick,
    })

    render(<CommunitySupportBanner variant="detail" />)

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})
