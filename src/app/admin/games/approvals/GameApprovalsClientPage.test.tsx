import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import GameApprovalsClientPage from './GameApprovalsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

const review = vi.fn<(input: unknown) => unknown>()
const bulkReject = vi.fn<(input: unknown) => unknown>()

function game(id: string, title: string) {
  return {
    id,
    title,
    status: ApprovalStatus.PENDING,
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    tgdbGameId: null,
    isErotic: false,
    submittedAt: new Date('2026-12-20T10:00:00Z'),
    system: { id: 'system', name: 'Nintendo GameCube', key: 'gamecube' },
    submitter: { id: 'user', name: 'kofi', email: 'kofi@example.org' },
  }
}

function show(query = '') {
  window.history.replaceState(null, '', `/admin/games/approvals${query}`)
  render(
    <ConfirmDialogProvider>
      <GameApprovalsClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({
          id: 'viewer',
          role: Role.MODERATOR,
          permissions: [PERMISSIONS.EDIT_GAMES],
        }),
        'games.stats': () => ({ total: 9, approved: 6, pending: 2, rejected: 1 }),
        'games.getPendingGames': () => ({
          games: [game('first', 'Pikmin'), game('second', 'Chibi-Robo')],
          pagination: { total: 2, pages: 1, page: 1, limit: 20 },
        }),
        'games.approveGame': review,
        'games.matchTitles': () => ({
          matches: [
            {
              candidates: [
                { id: 'first', title: 'Pikmin', handheldReportCount: 0 },
                { id: 'known', title: 'Pikmin 2', handheldReportCount: 3 },
              ],
            },
          ],
        }),
        'games.bulkRejectGames': bulkReject,
      }),
    },
  )
}

beforeEach(() => {
  review.mockReset().mockReturnValue({})
  bulkReject.mockReset().mockReturnValue({ rejectedCount: 2 })
})

describe('game approvals', () => {
  it('opens the next game after a decision and sends the one before it', async () => {
    show('?open=first')
    expect(await screen.findByRole('heading', { name: 'Pikmin' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(await screen.findByRole('heading', { name: 'Chibi-Robo' })).toBeInTheDocument()
    expect(review).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }))
    await waitFor(() =>
      expect(review).toHaveBeenCalledExactlyOnceWith({
        id: 'first',
        status: ApprovalStatus.APPROVED,
      }),
    )
  })

  it('shows approved games with a similar title, without the game itself', async () => {
    show('?open=first')
    const similar = await screen.findByRole('list', { name: 'Games with a similar title' })
    expect(within(similar).getAllByRole('link')).toHaveLength(1)
    expect(within(similar).getByRole('link', { name: /Pikmin 2/ })).toHaveAttribute(
      'href',
      '/games/known',
    )
  })

  it('takes a decision back with Z', async () => {
    show('?open=first')
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }))
    expect(screen.queryByRole('heading', { name: 'Pikmin' })).not.toBeInTheDocument()
    await userEvent.keyboard('z')

    expect(await screen.findByRole('heading', { name: 'Pikmin' })).toBeInTheDocument()
    expect(review).not.toHaveBeenCalled()
  })

  it('names the selected games before it rejects them', async () => {
    show()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Pikmin' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Chibi-Robo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Reject selected' }))

    const question = await screen.findByRole('alertdialog', { name: 'Reject 2 games?' })
    expect(question).toHaveTextContent('Pikmin, Chibi-Robo')
    await userEvent.click(within(question).getByRole('button', { name: 'Reject 2 games' }))
    expect(bulkReject).not.toHaveBeenCalled()
    fireEvent(window, new Event('pagehide'))
    await waitFor(() =>
      expect(bulkReject).toHaveBeenCalledExactlyOnceWith({ gameIds: ['first', 'second'] }),
    )
  })
})
