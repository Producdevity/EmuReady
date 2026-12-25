import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import AdminGamesClientPage from './AdminGamesClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const STAFF = [PERMISSIONS.APPROVE_GAMES, PERMISSIONS.DELETE_GAMES]
const remove = vi.fn<(input: unknown) => unknown>()
const review = vi.fn<(input: unknown) => unknown>()
const changeStatus = vi.fn<(input: unknown) => unknown>()

function game(id: string, title: string, status: ApprovalStatus, reports = 0) {
  return {
    id,
    title,
    status,
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    isErotic: false,
    submittedAt: null,
    submitter: null,
    system: { id: 'system', name: 'Nintendo Switch', key: null },
    _count: { listings: reports, pcListings: reports },
  }
}

async function chooseAction(title: string, action: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Actions for ${title}` }))
  await userEvent.click(await screen.findByRole('button', { name: action }))
}

function show(permissions: string[] = STAFF) {
  window.history.replaceState(null, '', '/admin/games')
  render(
    <ConfirmDialogProvider>
      <AdminGamesClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'viewer', role: Role.MODERATOR, permissions }),
        'systems.get': () => [],
        'games.stats': () => ({ total: 3, approved: 2, pending: 1, rejected: 0 }),
        'games.get': () => ({
          games: [
            game('used', 'Eternal Darkness', ApprovalStatus.APPROVED, 2),
            {
              ...game('unused', 'Pikmin', ApprovalStatus.APPROVED),
              boxartUrl: 'https://cdn.example/pikmin.png',
            },
            game('waiting', 'Chibi-Robo', ApprovalStatus.PENDING),
          ],
          pagination: { total: 3, pages: 1, page: 1, limit: 20 },
        }),
        'games.delete': remove,
        'games.approveGame': review,
        'games.updateStatus': changeStatus,
      }),
    },
  )
}

beforeEach(() => {
  for (const mutation of [remove, review, changeStatus]) mutation.mockReset().mockReturnValue({})
})

describe('admin games', () => {
  it('explains why a game with reports cannot be deleted', async () => {
    show()
    await chooseAction('Eternal Darkness', 'Delete')

    const dialog = await screen.findByRole('dialog', {
      name: 'Eternal Darkness cannot be deleted',
    })
    expect(dialog).toHaveTextContent('2 Handheld Reports and 2 PC Reports')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(remove).not.toHaveBeenCalled()
  })

  it('opens the images of a game', async () => {
    show()
    await chooseAction('Pikmin', 'View images')

    const dialog = await screen.findByRole('dialog', { name: 'Pikmin' })
    expect(within(dialog).getByRole('img', { name: 'Pikmin, box art' })).toBeInTheDocument()
  })

  it('deletes a game without reports after a question', async () => {
    show()
    await chooseAction('Pikmin', 'Delete')

    const question = await screen.findByRole('alertdialog', { name: 'Delete Pikmin?' })
    expect(question).toHaveTextContent('Reports that are pending, rejected or deleted count too.')
    expect(remove).not.toHaveBeenCalled()
    await userEvent.click(within(question).getByRole('button', { name: 'Delete game' }))
    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 'unused' }))
  })

  it('approves a waiting game right away', async () => {
    show()
    await chooseAction('Chibi-Robo', 'Approve')

    await waitFor(() =>
      expect(review).toHaveBeenCalledExactlyOnceWith({
        id: 'waiting',
        status: ApprovalStatus.APPROVED,
      }),
    )
  })

  it('changes the status of a game that was reviewed before', async () => {
    show()
    await chooseAction('Pikmin', 'Reject')
    const question = await screen.findByRole('alertdialog', { name: 'Reject this game?' })
    await userEvent.click(within(question).getByRole('button', { name: 'Reject game' }))

    await waitFor(() =>
      expect(changeStatus).toHaveBeenCalledExactlyOnceWith({
        gameId: 'unused',
        newStatus: ApprovalStatus.REJECTED,
      }),
    )
    expect(review).not.toHaveBeenCalled()
  })

  it('offers only what the permissions allow', async () => {
    show([])
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Pikmin' }))

    const menu = await screen.findByRole('dialog', { name: 'Actions for Pikmin' })
    expect(within(menu).getByRole('link', { name: 'Edit' })).toBeVisible()
    for (const name of ['Approve', 'Reject', 'Delete']) {
      expect(within(menu).queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })
})
