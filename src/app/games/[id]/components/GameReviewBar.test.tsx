import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { api } from '@/lib/api'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { GameReviewBar } from './GameReviewBar'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const approveGame = vi.fn((input: unknown) => input)

function GamePage() {
  const gameQuery = api.games.byId.useQuery({ id: 'game-1' })
  const viewerQuery = api.users.me.useQuery()
  return gameQuery.data && viewerQuery.data ? (
    <>
      <h1>Bayonetta</h1>
      <GameReviewBar game={gameQuery.data} viewer={viewerQuery.data} />
    </>
  ) : null
}

async function renderFor(viewer: { id: string; permissions: string[] }) {
  const ApiWrapper = createApiWrapper({
    'games.byId': () => ({
      id: 'game-1',
      title: 'Bayonetta',
      submittedBy: 'owner',
      submittedAt: new Date('2026-12-01T00:00:00Z'),
      submitter: { id: 'owner', name: 'Marlow' },
      status: ApprovalStatus.PENDING,
    }),
    'users.me': () => ({ role: Role.USER, ...viewer }),
    'games.approveGame': approveGame,
  })
  render(
    <ConfirmDialogProvider>
      <GamePage />
    </ConfirmDialogProvider>,
    { wrapper: ApiWrapper },
  )
  await screen.findByRole('heading', { name: 'Bayonetta' })
}

beforeEach(() => approveGame.mockClear())

it('approves a game', async () => {
  await renderFor({ id: 'staff', permissions: [PERMISSIONS.APPROVE_GAMES] })
  expect(screen.getByRole('link', { name: 'Marlow' })).toHaveAttribute('href', '/users/owner')
  await userEvent.click(screen.getByRole('button', { name: 'Approve' }))

  await waitFor(() =>
    expect(approveGame).toHaveBeenCalledExactlyOnceWith({
      id: 'game-1',
      status: ApprovalStatus.APPROVED,
    }),
  )
})

it('asks before it rejects a game', async () => {
  await renderFor({ id: 'staff', permissions: [PERMISSIONS.APPROVE_GAMES] })
  await userEvent.click(screen.getByRole('button', { name: 'Reject' }))
  expect(approveGame).not.toHaveBeenCalled()
  await userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reject' }),
  )

  await waitFor(() =>
    expect(approveGame).toHaveBeenCalledExactlyOnceWith({
      id: 'game-1',
      status: ApprovalStatus.REJECTED,
    }),
  )
})

it('tells the owner that the game waits, without a decision', async () => {
  await renderFor({ id: 'owner', permissions: [] })
  expect(screen.getByText(/This game is waiting for review/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('says nothing to other users', async () => {
  await renderFor({ id: 'other', permissions: [] })
  expect(screen.queryByText(/is waiting for review/)).not.toBeInTheDocument()
})
