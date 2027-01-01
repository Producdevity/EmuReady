import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BannedUserBadge } from './BannedUserBadge'

it('marks only banned users, in the words of the page if given', () => {
  const { container, rerender } = render(<BannedUserBadge isBanned={false} label="Banned" />)
  expect(container).toBeEmptyDOMElement()

  rerender(<BannedUserBadge isBanned />)
  expect(screen.getByText('Banned user')).toBeInTheDocument()

  rerender(<BannedUserBadge isBanned label="Banned" />)
  expect(screen.getByText('Banned')).toBeInTheDocument()
})
