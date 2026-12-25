import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import FeedPage from './FeedPage'

const mocks = vi.hoisted(() => ({ isSignedIn: true, query: '', feed: vi.fn(), change: vi.fn() }))

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: mocks.isSignedIn }),
  SignInButton: (props: { children: React.ReactNode }) => props.children,
}))
vi.mock('@/hooks/useUrlParams', () => ({
  useUrlParams: () => ({
    params: new URLSearchParams(mocks.query),
    changeParams: (change: (params: URLSearchParams) => void) => {
      const next = new URLSearchParams(mocks.query)
      change(next)
      mocks.change(next.toString())
    },
  }),
}))
vi.mock('@/lib/api', () => ({
  api: {
    social: {
      getActivityFeed: { useQuery: mocks.feed },
      getBulkFollowStatuses: { useQuery: () => ({}) },
    },
    users: { topContributorsSummary: { useQuery: () => ({}) }, me: { useQuery: () => ({}) } },
  },
}))

const report = {
  type: 'listing' as const,
  data: {
    id: 'report-1',
    createdAt: new Date(),
    author: { id: 'user-1', name: 'Marlow', profileImage: null },
    game: { title: 'Cuphead', imageUrl: null, boxartUrl: null, bannerUrl: null },
    device: { modelName: 'Odin 2', brand: { name: 'AYN' } },
    emulator: { name: 'Eden' },
    performance: { label: 'Great', rank: 2, description: null },
  },
}

beforeEach(() => {
  mocks.isSignedIn = true
  mocks.query = ''
  mocks.change.mockReset()
  mocks.feed.mockReset().mockReturnValue({
    data: { items: [report], pagination: { page: 1, pages: 1, total: 1, limit: 20 } },
  })
})

it('links a row to the report and its author', () => {
  render(<FeedPage />)

  expect(screen.getByRole('link', { name: 'Cuphead' })).toHaveAttribute(
    'href',
    '/listings/report-1',
  )
  expect(screen.getByRole('link', { name: 'Marlow' })).toHaveAttribute('href', '/users/user-1')
  expect(screen.getByText('AYN Odin 2, Eden')).toBeInTheDocument()
})

it('reads the filters from the address and starts a changed filter at page one', () => {
  mocks.query = 'type=listing&page=3'
  render(<FeedPage />)

  expect(mocks.feed).toHaveBeenLastCalledWith(
    { page: 3, limit: 20, scope: 'following', type: 'listing' },
    expect.anything(),
  )
  fireEvent.click(screen.getByRole('radio', { name: 'Everyone' }))
  expect(mocks.change).toHaveBeenLastCalledWith('type=listing&scope=community')
  fireEvent.click(screen.getByRole('radio', { name: 'All' }))
  expect(mocks.change).toHaveBeenLastCalledWith('')
})

it('explains an empty feed of followed users', () => {
  mocks.feed.mockReturnValue({
    data: { items: [], pagination: { page: 1, pages: 0, total: 0, limit: 20 } },
  })
  render(<FeedPage />)

  expect(screen.getByText('No reports from people you follow')).toBeInTheDocument()
})

it('asks a visitor to sign in', () => {
  mocks.isSignedIn = false
  render(<FeedPage />)

  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(mocks.feed).not.toHaveBeenCalled()
})
