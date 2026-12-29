import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { SearchDialog } from './SearchDialog'

const { push, trackSearch } = vi.hoisted(() => ({ push: vi.fn(), trackSearch: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch }))
vi.mock('@/lib/api', () => ({
  api: {
    games: { search: { useQuery: () => ({ isFetching: true }) } },
    devices: { get: { useQuery: () => ({ isFetching: true }) } },
    emulators: { get: { useQuery: () => ({ isFetching: true }) } },
  },
}))

beforeEach(() => vi.clearAllMocks())

function search(text: string) {
  const field = screen.getByRole('combobox')
  fireEvent.change(field, { target: { value: text } })
  fireEvent.submit(field)
}

it('focuses the search field as soon as it opens', async () => {
  render(<SearchDialog location="navbar" isOpen onClose={vi.fn()} />)
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
})

it('opens the results, tracks the search and closes', () => {
  const onClose = vi.fn()
  render(<SearchDialog location="navbar" isOpen onClose={onClose} />)
  search('  Mario & Luigi ')

  expect(push).toHaveBeenCalledWith('/games?search=Mario%20%26%20Luigi&listingFilter=all')
  expect(trackSearch).toHaveBeenCalledExactlyOnceWith('Mario & Luigi', 'navbar')
  expect(onClose).toHaveBeenCalledOnce()
})

it('does nothing for an empty search', () => {
  const onClose = vi.fn()
  render(<SearchDialog location="navbar" isOpen onClose={onClose} />)
  search('   ')

  expect(push).not.toHaveBeenCalled()
  expect(trackSearch).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

it('starts empty each time it opens', () => {
  const { rerender } = render(<SearchDialog location="navbar" isOpen onClose={vi.fn()} />)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zelda' } })
  rerender(<SearchDialog location="navbar" isOpen={false} onClose={vi.fn()} />)
  rerender(<SearchDialog location="navbar" isOpen onClose={vi.fn()} />)
  expect(screen.getByRole('combobox')).toHaveValue('')
})
