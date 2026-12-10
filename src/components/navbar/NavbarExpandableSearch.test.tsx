import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { gtag } from '@/lib/analytics/gtag'
import NavbarExpandableSearch from './NavbarExpandableSearch'

const push = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/analytics/gtag', () => ({ gtag: vi.fn() }))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('opens the search results and reports the search without the typed words', async () => {
  render(<NavbarExpandableSearch />)
  fireEvent.click(screen.getByRole('button', { name: 'Search games' }))
  const input = await screen.findByPlaceholderText('Search games...')

  fireEvent.change(input, { target: { value: ' zelda ' } })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(push).toHaveBeenCalledWith('/games?search=zelda')
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'search', { search_location: 'navbar' })
})
