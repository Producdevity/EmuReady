import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BannedUserBadge } from './BannedUserBadge'

describe('BannedUserBadge', () => {
  it('renders nothing for an author who is not banned', () => {
    const { container } = render(<BannedUserBadge isBanned={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the default label for a banned author', () => {
    render(<BannedUserBadge isBanned />)
    expect(screen.getByText('BANNED USER')).toBeInTheDocument()
  })

  it('renders a custom label', () => {
    render(<BannedUserBadge isBanned label="BANNED" />)
    expect(screen.getByText('BANNED')).toBeInTheDocument()
    expect(screen.queryByText('BANNED USER')).not.toBeInTheDocument()
  })

  it('forwards className and size to the badge', () => {
    render(<BannedUserBadge isBanned size="md" className="mt-1 custom-class" />)
    const badge = screen.getByText('BANNED USER')
    expect(badge.className).toContain('mt-1')
    expect(badge.className).toContain('custom-class')
    expect(badge.className).toContain('px-2')
  })
})
