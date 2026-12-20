import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GetGamesSchema } from '@/schemas/game'
import { UrlProvider } from '@/test/navigation'
import GamesPage from './GamesPage'
import type GameFilters from './components/GameFilters'
import type { RouterInput } from '@/types/trpc'
import type { ComponentProps } from 'react'

const mocks = vi.hoisted(() => ({
  queryGames: vi.fn<(input: RouterInput['games']['get']) => unknown>(),
}))

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: null }) }))
vi.mock('@/lib/api', () => ({
  api: {
    users: { me: { useQuery: () => ({ data: null }) } },
    systems: { get: { useQuery: () => ({ data: [] }) } },
    games: { get: { useQuery: mocks.queryGames } },
  },
}))
vi.mock('./components/GameFilters', () => ({
  default: function GameFiltersInput(props: ComponentProps<typeof GameFilters>) {
    return (
      <>
        <input aria-label="Game search" value={props.search} onChange={props.onSearchChange} />
        <button onClick={() => props.onSystemChange('switch')}>Choose Switch</button>
        <button onClick={() => props.onListingFilterChange('withListings')}>
          Only with reports
        </button>
      </>
    )
  },
}))

function openPage(query: string) {
  window.history.replaceState(null, '', `/games?${query}`)
  return render(<GamesPage />, { wrapper: UrlProvider })
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

describe('games library search navigation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    mocks.queryGames.mockReturnValue({ data: { games: [] }, isPending: false })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    { raw: '2.7', page: 2 },
    { raw: '-1', page: 1 },
    { raw: 'invalid', page: 1 },
    { raw: String(Number.MAX_SAFE_INTEGER), page: 1 },
    { raw: String(Number.MAX_SAFE_INTEGER + 1), page: 1 },
    {
      raw: String(Math.floor(Number.MAX_SAFE_INTEGER / 12) + 1),
      page: Math.floor(Number.MAX_SAFE_INTEGER / 12) + 1,
    },
    { raw: String(Math.floor(Number.MAX_SAFE_INTEGER / 12) + 2), page: 1 },
  ])('normalizes the URL page $raw before querying', (testCase) => {
    openPage(`page=${testCase.raw}`)
    expect(mocks.queryGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: testCase.page, limit: 12 }),
    )
    expect(GetGamesSchema.safeParse(mocks.queryGames.mock.lastCall?.[0]).success).toBe(true)
  })

  it('follows a search that was opened from elsewhere', () => {
    openPage('search=Zelda')
    act(() => {
      window.history.replaceState(null, '', '/games?search=Dark+Souls')
    })

    expect(screen.getByLabelText('Game search')).toHaveValue('Dark Souls')
    expect(mocks.queryGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Dark Souls' }),
    )
  })

  it('searches after a pause in typing, keeps the system and returns to the first page', () => {
    openPage('search=Zelda&systemId=switch&page=3')
    fireEvent.change(screen.getByLabelText('Game search'), { target: { value: 'Mario' } })
    advance(499)

    expect(screen.getByLabelText('Game search')).toHaveValue('Mario')
    expect(mocks.queryGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Zelda', systemId: 'switch', page: 3 }),
    )

    advance(1)
    expect(window.location.search).toBe('?search=Mario&systemId=switch')
    expect(mocks.queryGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Mario', systemId: 'switch', page: 1 }),
    )
  })

  it('keeps a system that is chosen while a search is pending', () => {
    openPage('search=Zelda')
    fireEvent.change(screen.getByLabelText('Game search'), { target: { value: 'Mario' } })
    fireEvent.click(screen.getByRole('button', { name: 'Choose Switch' }))
    advance(500)

    expect(window.location.search).toBe('?search=Mario&systemId=switch')
  })

  it('adds a system choice to the browser history and leaves defaults out of the address', () => {
    openPage('page=3&listingFilter=all')
    const entries = window.history.length
    fireEvent.click(screen.getByRole('button', { name: 'Choose Switch' }))
    expect(window.history.length).toBe(entries + 1)
    expect(window.location.search).toBe('?listingFilter=all&systemId=switch')

    fireEvent.click(screen.getByRole('button', { name: 'Only with reports' }))
    expect(window.location.search).toBe('?systemId=switch')
  })
  it.each([
    { query: 'hideNoListings=false', listingFilter: 'all' },
    { query: 'hideNoListings=true', listingFilter: 'withListings' },
    { query: '', listingFilter: 'withListings' },
    { query: 'listingFilter=noListings&hideNoListings=false', listingFilter: 'noListings' },
    { query: 'listingFilter=bogus', listingFilter: 'withListings' },
  ])('reads the report filter from "$query"', (testCase) => {
    openPage(testCase.query)
    expect(mocks.queryGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ listingFilter: testCase.listingFilter }),
    )
  })

  it('drops the old hideNoListings parameter once the filter changes', () => {
    openPage('hideNoListings=false')
    fireEvent.click(screen.getByRole('button', { name: 'Only with reports' }))
    expect(window.location.search).toBe('')
  })
})
