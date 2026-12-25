import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApprovalStatus } from '@orm'
import BookmarkButton from './BookmarkButton'
import { BookmarkRow } from './BookmarkRow'

const state = vi.hoisted(() => ({
  user: { id: 'viewer' },
  isBookmarked: true,
  isPending: false,
  isStatusPending: false,
  isStatusError: false,
  handleToggle: vi.fn(),
}))
vi.mock('@/features/bookmarks/client/hooks/useBookmarkToggle', () => ({
  useBookmarkToggle: () => state,
}))
const id = '00000000-0000-4000-a000-000000000001'

beforeEach(() => {
  vi.clearAllMocks()
  state.isPending = false
  state.isStatusPending = false
  state.isStatusError = false
  state.isBookmarked = true
})

describe('bookmark actions', () => {
  it('toggles without activating the report row navigation', () => {
    const navigate = vi.fn()
    render(
      <a href="#report" onClick={navigate} onAuxClick={navigate}>
        <BookmarkButton reportType="handheld" reportId={id} />
      </a>,
    )
    const button = screen.getByRole('button', { name: 'Remove from saved' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    fireEvent(button, new MouseEvent('auxclick', { bubbles: true, button: 1 }))
    expect(state.handleToggle).toHaveBeenCalledOnce()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('disables repeated writes while a mutation is pending', () => {
    state.isPending = true
    render(<BookmarkButton reportType="pc" reportId={id} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove from saved' }))
    expect(state.handleToggle).not.toHaveBeenCalled()
  })

  it('keeps the saved-row action outside the report link', () => {
    const brand = { id, name: 'Brand' }
    render(
      <BookmarkRow
        variant="handheld"
        status={{ isBookmarked: true, isPending: false, isError: false }}
        item={{
          id,
          createdAt: new Date(),
          listing: {
            id,
            createdAt: new Date(),
            status: ApprovalStatus.APPROVED,
            successRate: 0,
            upvoteCount: 0,
            voteCount: 0,
            _count: { comments: 0 },
            author: { id, name: 'Tester', profileImage: null },
            game: {
              id,
              title: 'Mario',
              imageUrl: null,
              boxartUrl: null,
              bannerUrl: null,
              system: { id, name: 'Nintendo Switch 2', key: 'nintendo_switch_2' },
            },
            emulator: { id, name: 'NX', logo: null },
            device: { id, modelName: 'Device', brand },
            performance: { id: 1, label: 'Perfect', rank: 1, description: 'Plays perfectly.' },
          },
        }}
      />,
    )
    const button = screen.getByRole('button', { name: 'Remove from saved' })
    expect(button.closest('a')).toBeNull()
    expect(screen.getByRole('link')).toHaveAttribute('href', `/listings/${id}`)
  })
})

it('keeps the unavailable status explanation keyboard-accessible without permitting writes', async () => {
  state.isStatusError = true
  render(<BookmarkButton reportType="handheld" reportId={id} />)
  const button = screen.getByRole('button', { name: 'Saved reports could not be loaded' })
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(button).not.toHaveAttribute('aria-pressed')
  act(() => button.focus())
  expect(button).toHaveFocus()
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Saved reports could not be loaded')
  fireEvent.click(button)
  expect(state.handleToggle).not.toHaveBeenCalled()
})

it('does not announce a bookmark state before status resolution', () => {
  state.isStatusPending = true
  render(<BookmarkButton reportType="handheld" reportId={id} />)
  const button = screen.getByRole('button')
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(button).not.toHaveAttribute('aria-pressed')
})
