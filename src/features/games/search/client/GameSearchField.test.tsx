import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { GameSearchField } from './GameSearchField'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  trackSearch: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch: mocks.trackSearch }))
vi.mock('@/lib/api', () => ({ api: { games: { search: { useQuery: mocks.useQuery } } } }))
vi.mock('@/hooks/useDebouncedValue', () => ({ default: (value: string) => value }))

const zelda = {
  id: 'zelda',
  title: 'Zelda',
  imageUrl: null,
  boxartUrl: null,
  bannerUrl: null,
  systemName: 'Nintendo Switch',
  reportCount: 12,
}

const onNavigate = vi.fn()
const onDismiss = vi.fn()

function type(text: string) {
  render(
    <GameSearchField
      location="home"
      results="floating"
      onNavigate={onNavigate}
      onDismiss={onDismiss}
    />,
  )
  const field = screen.getByRole('searchbox', { name: 'Search games' })
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value: text } })
  return field
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useQuery.mockReturnValue({ data: [zelda], isError: false, isFetching: false })
})

it('shows matching games with their system and report count', () => {
  type('zel')

  const game = screen.getByRole('link', { name: /Zelda/ })
  expect(game).toHaveAttribute('href', '/games/zelda')
  expect(game).toHaveTextContent('Nintendo Switch')
  expect(game).toHaveTextContent('12 reports')
  expect(screen.getByRole('link', { name: /See all results/ })).toHaveAttribute(
    'href',
    '/games?search=zel',
  )
})

it('waits for a second character before searching', () => {
  type('z')

  expect(mocks.useQuery).toHaveBeenLastCalledWith(
    { query: 'z' },
    expect.objectContaining({ enabled: false }),
  )
  expect(screen.queryByRole('link')).toBeNull()
})

it('opens all results on Enter and reports the search', () => {
  const field = type('  Mario & Luigi ')
  fireEvent.submit(field)

  expect(mocks.push).toHaveBeenCalledWith('/games?search=Mario%20%26%20Luigi')
  expect(mocks.trackSearch).toHaveBeenCalledExactlyOnceWith('Mario & Luigi', 'home')
  expect(onNavigate).toHaveBeenCalledOnce()
})

it('does nothing for an empty search', () => {
  fireEvent.submit(type('   '))

  expect(mocks.push).not.toHaveBeenCalled()
  expect(mocks.trackSearch).not.toHaveBeenCalled()
  expect(onNavigate).not.toHaveBeenCalled()
})

it('moves between the field and the results with the arrow keys', () => {
  const field = type('zel')
  field.focus()
  fireEvent.keyDown(field, { key: 'ArrowDown' })
  const game = screen.getByRole('link', { name: /Zelda/ })
  expect(game).toHaveFocus()

  fireEvent.keyDown(game, { key: 'ArrowUp' })
  expect(field).toHaveFocus()
})

it('closes the results on Escape and when the focus leaves', () => {
  const field = type('zel')
  fireEvent.keyDown(field, { key: 'Escape' })
  expect(screen.queryByRole('link')).toBeNull()
  expect(onDismiss).toHaveBeenCalledOnce()

  fireEvent.change(field, { target: { value: 'zeld' } })
  expect(screen.getByRole('link', { name: /Zelda/ })).toBeInTheDocument()
  fireEvent.blur(field)
  expect(screen.queryByRole('link')).toBeNull()
})

it('keeps the results open while a result is clicked', () => {
  type('zel')
  const game = screen.getByRole('link', { name: /Zelda/ })

  expect(fireEvent.mouseDown(game)).toBe(false)
  game.addEventListener('click', (event) => event.preventDefault())
  fireEvent.click(game)
  expect(mocks.trackSearch).toHaveBeenCalledExactlyOnceWith('zel', 'home')
  expect(onNavigate).toHaveBeenCalledOnce()
})

it('is dismissed when the focus leaves an empty field', () => {
  fireEvent.blur(type(''))
  expect(onDismiss).toHaveBeenCalledOnce()
})

it('says when nothing matches and when the search fails', () => {
  mocks.useQuery.mockReturnValue({ data: [], isError: false, isFetching: false })
  type('zzz')
  expect(screen.getByRole('status')).toHaveTextContent('No games found for "zzz"')

  mocks.useQuery.mockReturnValue({ data: undefined, isError: true, isFetching: false })
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzzz' } })
  expect(screen.getByRole('status')).toHaveTextContent('Search is not working right now')
})
