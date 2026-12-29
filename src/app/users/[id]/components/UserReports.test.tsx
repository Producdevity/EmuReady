import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { ApprovalStatus } from '@orm'
import { UserReports } from './UserReports'

type Props = Parameters<typeof UserReports>[0]

const setFilter = vi.fn()

const state: ReturnType<typeof useUserPageState> = {
  tab: null,
  setTab: vi.fn(),
  searchText: '',
  setSearchText: vi.fn(),
  search: '',
  filters: {
    rating: undefined,
    system: undefined,
    emulator: undefined,
    pcEmulator: undefined,
    device: undefined,
  },
  setFilter,
  clearResults: vi.fn(),
  getPage: () => 1,
  setPage: vi.fn(),
}

function createReport(id: string, createdAt: string): Props['user']['listings']['items'][number] {
  return {
    id,
    createdAt: new Date(createdAt),
    status: ApprovalStatus.APPROVED,
    successRate: 0,
    voteCount: 0,
    upvoteCount: 0,
    device: { brand: { id: 'ayn', name: 'AYN' }, modelName: 'Odin 2' },
    game: {
      title: `Game ${id}`,
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      system: { id: 'switch', name: 'Switch', key: null },
    },
    emulator: { name: 'Eden' },
    performance: { label: 'Great', rank: 2, description: null },
  }
}

const pagination = {
  total: 0,
  pages: 0,
  page: 1,
  offset: 0,
  limit: 16,
  hasNextPage: false,
  hasPreviousPage: false,
}

const user: Props['user'] = {
  listings: {
    items: [
      { ...createReport('a', '2020-03-14T12:00:00Z'), voteCount: 12, upvoteCount: 9 },
      createReport('b', '2020-02-10T12:00:00Z'),
    ],
    pagination: { ...pagination, total: 2, pages: 1 },
  },
  pcListings: { items: [], pagination },
  votes: { items: [], pagination },
  _count: {
    listings: 2,
    pcListings: 0,
    votes: 0,
    submittedGames: 0,
    followers: 0,
    following: 0,
  },
  filterOptions: {
    devices: [
      { id: 'odin', label: 'AYN Odin 2', count: 1138 },
      { id: 'pocket', label: 'Retroid Pocket 5', count: 2 },
    ],
    emulators: ['Eden'],
    pcEmulators: ['Dolphin'],
    emulatorLogos: {},
    systems: [],
  },
  ratings: [],
}

function show(changes: Partial<typeof state> = {}, shown = user) {
  render(<UserReports user={shown} tab="listings" state={{ ...state, ...changes }} tabBar={null} />)
}

it('groups the reports by month', () => {
  show()

  const march = screen.getByRole('region', { name: 'March 2020' })
  expect(within(march).getAllByRole('link')).toHaveLength(1)
  expect(march).toHaveTextContent('9 of 12 helpful')
  expect(screen.getByRole('region', { name: 'February 2020' })).not.toHaveTextContent('helpful')
  expect(screen.getAllByText('Switch, Eden, AYN Odin 2')).toHaveLength(2)
})

it('shows search results as one list with full dates', () => {
  show({ search: 'game', searchText: 'game' })

  expect(screen.queryByRole('region')).not.toBeInTheDocument()
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Mar 14, 2020')
})

it('narrows the reports to a device', () => {
  show()

  expect(screen.getByRole('button', { name: 'All devices' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  fireEvent.click(screen.getByRole('button', { name: 'AYN Odin 2 1,138' }))
  expect(setFilter).toHaveBeenCalledWith('device', 'odin')
})

it('opens the other filters, and shows them at once when one is set', () => {
  show()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  expect(screen.getAllByRole('combobox')).toHaveLength(3)
})

it('offers only PC emulators when filtering PC Reports', async () => {
  render(
    <UserReports
      user={{ ...user, _count: { ...user._count, pcListings: 1 } }}
      tab="pcListings"
      state={state}
      tabBar={null}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.click(screen.getByRole('combobox', { name: 'Emulator' }))
  expect(screen.queryByRole('option', { name: /Eden/ })).toBeNull()
  fireEvent.click(await screen.findByRole('option', { name: /Dolphin/ }))
  expect(setFilter).toHaveBeenCalledWith('pcEmulator', 'Dolphin')
})

it('moves to the last page when the page in the address does not exist', () => {
  const setPage = vi.fn()
  const listings = { items: [], pagination: { ...pagination, total: 20, pages: 2, page: 9 } }
  show({ setPage }, { ...user, listings })

  expect(setPage).toHaveBeenCalledExactlyOnceWith('listings', 2)
})
