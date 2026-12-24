import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import MobileSearchOverlay from './MobileSearchOverlay'

const { push, trackSearch } = vi.hoisted(() => ({ push: vi.fn(), trackSearch: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch }))
vi.mock('@/lib/api', () => ({
  api: { games: { search: { useQuery: () => ({ data: [], isError: false, isFetching: false }) } } },
}))

beforeEach(() => vi.clearAllMocks())

function search(text: string) {
  const field = screen.getByRole('searchbox', { name: 'Search games' })
  fireEvent.change(field, { target: { value: text } })
  fireEvent.submit(field)
}

it('focuses the search field as soon as it opens', async () => {
  render(<MobileSearchOverlay isOpen onClose={vi.fn()} />)
  await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
})

it('opens the results, tracks the search and closes', () => {
  const onClose = vi.fn()
  render(<MobileSearchOverlay isOpen onClose={onClose} />)
  search('  Mario & Luigi ')

  expect(push).toHaveBeenCalledWith('/games?search=Mario%20%26%20Luigi')
  expect(trackSearch).toHaveBeenCalledExactlyOnceWith('Mario & Luigi', 'navbar')
  expect(onClose).toHaveBeenCalledOnce()
})

it('does nothing for an empty search', () => {
  const onClose = vi.fn()
  render(<MobileSearchOverlay isOpen onClose={onClose} />)
  search('   ')

  expect(push).not.toHaveBeenCalled()
  expect(trackSearch).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

it('starts empty each time it opens', () => {
  const { rerender } = render(<MobileSearchOverlay isOpen onClose={vi.fn()} />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zelda' } })
  rerender(<MobileSearchOverlay isOpen={false} onClose={vi.fn()} />)
  rerender(<MobileSearchOverlay isOpen onClose={vi.fn()} />)
  expect(screen.getByRole('searchbox')).toHaveValue('')
})
