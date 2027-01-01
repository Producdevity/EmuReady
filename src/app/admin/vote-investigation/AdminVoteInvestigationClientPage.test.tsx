import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createAdminUser, createViewer, onePage, TEST_USER_ID } from '@/test/admin-users'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import AdminVoteInvestigationClientPage from './AdminVoteInvestigationClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const GAME = { title: 'Cuphead', imageUrl: null, boxartUrl: null, bannerUrl: null }
const VOTE = {
  id: 'vote',
  value: true,
  createdAt: new Date('2026-12-22T21:02:00Z'),
  type: 'handheld',
  listingId: 'report',
  game: GAME,
  hardware: 'AYN Odin 2',
  emulator: 'Eden',
}
const votes = vi.fn<(input: unknown) => unknown>()
const nullify = vi.fn<(input: unknown) => unknown>()
const votesForAuthor = vi.fn<(input: unknown) => unknown>()

function renderPage(address: string, user = createAdminUser({ name: 'pixelmoss' })) {
  window.history.replaceState(null, '', address)
  render(<AdminVoteInvestigationClientPage />, {
    wrapper: createApiWrapper({
      'users.me': () => createViewer(Role.MODERATOR),
      'users.get': () => ({
        users: [user],
        pagination: onePage(1),
      }),
      'voteInvestigation.getUserVotes': votes,
      'voteInvestigation.getVotesOnAuthorListings': votesForAuthor,
      'voteInvestigation.nullifyVotes': nullify,
      'voteInvestigation.analyzePatterns': () => ({
        summary: {
          totalVotes: 214,
          upvotes: 209,
          downvotes: 5,
          nullifiedVotes: 3,
          downvotePercentage: 2,
          votesLast24h: 31,
          votesLast7d: 40,
          averageVotesPerDay: 3,
        },
        targetedAuthors: [
          {
            authorId: 'kofi',
            authorName: 'kofi',
            totalVotes: 31,
            downvotes: 0,
            concentration: 14.49,
          },
        ],
        flags: [
          { type: 'RAPID_VOTING', severity: 'high', description: '31 votes within 5 minutes' },
        ],
      }),
    }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  votes.mockResolvedValue({
    items: [{ ...VOTE, nullifiedAt: new Date(), authorId: 'kofi', authorName: 'kofi' }],
    pagination: onePage(1),
  })
  nullify.mockResolvedValue({})
  votesForAuthor.mockResolvedValue({
    items: ['tarn', 'sable'].map((name) => ({
      voterId: name,
      voterName: name,
      totalVotes: 1,
      upvotes: 1,
      downvotes: 0,
      votes: [{ ...VOTE, id: `${name}-vote`, game: { ...GAME, title: `Game of ${name}` } }],
    })),
    summary: { totalVotes: 2, upvotes: 2, downvotes: 0, largestVoterVotes: 1 },
    pagination: onePage(2),
  })
})

it('asks for a user first', async () => {
  renderPage('/admin/vote-investigation')
  expect(await screen.findByText('No user chosen')).toBeInTheDocument()
})

it('shows the votes of the user in the address with the votes that are not counted', async () => {
  renderPage(`/admin/vote-investigation?userId=${TEST_USER_ID}`)

  expect(await screen.findByText('31 votes within 5 minutes')).toBeInTheDocument()
  expect(screen.getByText('High risk')).toBeInTheDocument()
  expect(screen.getByText(/No, 2%/)).toBeInTheDocument()
  expect(await screen.findByText('Not counted')).toBeInTheDocument()
  expect(screen.getByText('AYN Odin 2, Eden')).toBeInTheDocument()
  expect(screen.getByText('31 Yes, 0 No, 14% of all votes')).toBeInTheDocument()
  expect(votes).toHaveBeenLastCalledWith(
    expect.objectContaining({ userId: TEST_USER_ID, includeNullified: true }),
  )
})

it('stops counting votes only with a reason', async () => {
  renderPage(`/admin/vote-investigation?userId=${TEST_USER_ID}`)
  await userEvent.click(await screen.findByRole('button', { name: 'Do not count votes' }))
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Do not count the votes of pixelmoss?' }),
  )
  const confirm = dialog.getByRole('button', { name: 'Do not count votes' })
  expect(confirm).toBeDisabled()
  await userEvent.type(dialog.getByRole('textbox'), 'Vote ring')
  await userEvent.click(confirm)

  await waitFor(() =>
    expect(nullify).toHaveBeenCalledWith({ userId: TEST_USER_ID, reason: 'Vote ring' }),
  )
})

it('shows the votes of someone with the same role without a way to change them', async () => {
  renderPage(
    `/admin/vote-investigation?userId=${TEST_USER_ID}`,
    createAdminUser({ role: Role.MODERATOR }),
  )

  expect(await screen.findByText('Not counted')).toBeInTheDocument()
  for (const name of ['Do not count votes', 'Count votes again']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  }
})

it('shows the votes of the chosen voter', async () => {
  renderPage(`/admin/vote-investigation?userId=${TEST_USER_ID}&votes=for`)

  expect(await screen.findByText('Game of tarn')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /sable/ }))
  expect(screen.getByText('Game of sable')).toBeInTheDocument()
  expect(screen.queryByText('Game of tarn')).not.toBeInTheDocument()
})
