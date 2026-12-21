import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import NavbarExpandableSearch from './NavbarExpandableSearch'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch: vi.fn() }))
vi.mock('@/lib/api', () => ({
  api: { games: { search: { useQuery: () => ({ data: [], isError: false, isFetching: false }) } } },
}))

it('opens a focused search field and closes it on Escape', () => {
  render(<NavbarExpandableSearch />)
  fireEvent.click(screen.getByRole('button', { name: 'Search games' }))
  const field = screen.getByRole('searchbox', { name: 'Search games' })
  expect(field).toHaveFocus()

  fireEvent.keyDown(field, { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'Search games' })).toBeInTheDocument()
})
