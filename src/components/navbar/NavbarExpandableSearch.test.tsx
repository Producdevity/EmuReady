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

async function search(value: string) {
  render(<NavbarExpandableSearch />)
  fireEvent.click(screen.getByRole('button', { name: 'Search games' }))
  const input = await screen.findByPlaceholderText('Search games...')
  fireEvent.change(input, { target: { value } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

it('opens the search results and reports the search', async () => {
  await search(' zelda ')

  expect(push).toHaveBeenCalledWith('/games?search=zelda')
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'search', {
    search_term: 'zelda',
    search_location: 'navbar',
  })
})

it('does not report a search that contains an email address', async () => {
  await search('me@example.com')

  expect(push).toHaveBeenCalledWith('/games?search=me%40example.com')
  expect(gtag).not.toHaveBeenCalled()
})
