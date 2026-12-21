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
})
