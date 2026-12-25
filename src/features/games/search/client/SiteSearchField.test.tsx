import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { SiteSearchField } from './SiteSearchField'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  trackSearch: vi.fn(),
  useGames: vi.fn(),
  useDevices: vi.fn(),
  useEmulators: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch: mocks.trackSearch }))
vi.mock('@/lib/api', () => ({
  api: {
    games: { search: { useQuery: mocks.useGames } },
    devices: { get: { useQuery: mocks.useDevices } },
    emulators: { get: { useQuery: mocks.useEmulators } },
  },
}))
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
const odin = {
  id: 'odin',
  modelName: 'Odin 2',
  brand: { name: 'AYN' },
  soc: { name: 'Snapdragon 8 Gen 2' },
  _count: { listings: 3 },
}
const eden = { id: 'eden', name: 'Eden', systems: [{ name: 'Switch' }], _count: { listings: 9 } }

const onNavigate = vi.fn()
const onEscape = vi.fn()

function answer(data: object) {
  return { data, isError: false, isFetching: false, isPlaceholderData: false }
}

function type(text: string) {
  render(
    <SiteSearchField
      location="home"
      results="floating"
      onNavigate={onNavigate}
      onEscape={onEscape}
    />,
  )
  const field = screen.getByRole('combobox', { name: 'Search games, devices and emulators' })
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value: text } })
  return field
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useGames.mockReturnValue(answer({ games: [zelda], total: 8 }))
  mocks.useDevices.mockReturnValue(answer({ devices: [odin] }))
  mocks.useEmulators.mockReturnValue(answer({ emulators: [eden] }))
})

it('finds games, devices and emulators, and links to all games that match', () => {
  type('zel')

  const options = screen.getAllByRole('option')
  expect(options.map((option) => option.getAttribute('href'))).toEqual([
    '/games/zelda',
    '/devices?deviceId=odin',
    '/emulators?emulatorId=eden',
    '/games?search=zel&listingFilter=all',
  ])
  expect(options[0]).toHaveTextContent('Nintendo Switch')
  expect(options[0]).toHaveTextContent('12 reports')
  expect(options[1]).toHaveTextContent('AYN Odin 2')
  expect(options[3]).toHaveTextContent('All 8 games that match “zel”')
})

it('leaves out the last row when every game that matches is shown', () => {
  mocks.useGames.mockReturnValue(answer({ games: [zelda], total: 1 }))
  type('zel')
  expect(screen.queryByRole('option', { name: /that match/ })).toBeNull()
})

it('waits for a second character before searching', () => {
  type('z')

  expect(mocks.useGames).toHaveBeenLastCalledWith(
    { query: 'z' },
    expect.objectContaining({ enabled: false }),
  )
  expect(screen.queryByRole('option')).toBeNull()
})

it('opens the marked row on Enter, and marks another one with the arrow keys', () => {
  const field = type('zel')
  expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Zelda')

  fireEvent.keyDown(field, { key: 'ArrowDown' })
  const device = screen.getByRole('option', { selected: true })
  expect(device).toHaveTextContent('Odin 2')
  expect(field).toHaveAttribute('aria-activedescendant', device.id)

  fireEvent.submit(field)
  expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/devices?deviceId=odin')
  expect(mocks.trackSearch).toHaveBeenCalledExactlyOnceWith('zel', 'home')
  expect(onNavigate).toHaveBeenCalledOnce()
})

it('opens the games with the text on Enter while the results are still from an earlier text', () => {
  mocks.useGames.mockReturnValue({
    ...answer({ games: [zelda], total: 1 }),
    isPlaceholderData: true,
  })
  fireEvent.submit(type('  Mario & Luigi '))

  expect(mocks.push).toHaveBeenCalledWith('/games?search=Mario%20%26%20Luigi&listingFilter=all')
  expect(mocks.trackSearch).toHaveBeenCalledExactlyOnceWith('Mario & Luigi', 'home')
})

it('does nothing for an empty search', () => {
  fireEvent.submit(type('   '))

  expect(mocks.push).not.toHaveBeenCalled()
  expect(mocks.trackSearch).not.toHaveBeenCalled()
  expect(onNavigate).not.toHaveBeenCalled()
})

it('closes the results on Escape and when the focus leaves', () => {
  const field = type('zel')
  fireEvent.keyDown(field, { key: 'Escape' })
  expect(screen.queryByRole('option')).toBeNull()
  expect(field).toHaveAttribute('aria-expanded', 'false')
  expect(onEscape).toHaveBeenCalledOnce()

  fireEvent.change(field, { target: { value: 'zeld' } })
  expect(screen.getByRole('option', { name: /Zelda/ })).toBeInTheDocument()
  fireEvent.blur(field)
  expect(screen.queryByRole('option')).toBeNull()
})

it('keeps the results open while a result is clicked', () => {
  type('zel')
  const game = screen.getByRole('option', { name: /Zelda/ })

  expect(fireEvent.mouseDown(game)).toBe(false)
  game.addEventListener('click', (event) => event.preventDefault())
  fireEvent.click(game)
  expect(mocks.trackSearch).toHaveBeenCalledExactlyOnceWith('zel', 'home')
  expect(onNavigate).toHaveBeenCalledOnce()
})

it('says when nothing matches and when the search fails', () => {
  mocks.useGames.mockReturnValue(answer({ games: [], total: 0 }))
  mocks.useDevices.mockReturnValue(answer({ devices: [] }))
  mocks.useEmulators.mockReturnValue(answer({ emulators: [] }))
  type('zzz')
  expect(screen.getByRole('status')).toHaveTextContent(
    'No games, devices or emulators found for “zzz”.',
  )

  mocks.useGames.mockReturnValue({ data: undefined, isError: true, isFetching: false })
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzzz' } })
  expect(screen.getByRole('status')).toHaveTextContent("Search isn't working right now")
})
