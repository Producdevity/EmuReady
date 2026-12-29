import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthorCell } from './AuthorCell'

const NAME = 'a_rather_long_user_name'

function renderName(textWidth: number) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(86)
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(textWidth)
  const author = {
    id: '00000000-0000-4000-a000-000000000001',
    name: NAME,
    profileImage: null,
    isBanned: false,
  }
  render(<AuthorCell report={{ author, isVerifiedDeveloper: false }} />)
  fireEvent.focus(screen.getByRole('link', { name: NAME }))
}

describe('AuthorCell', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the full name in a tooltip when the column cuts it', () => {
    renderName(120)
    expect(screen.getByRole('tooltip')).toHaveTextContent(NAME)
  })

  it('shows no tooltip for a name that fits', () => {
    renderName(86)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
