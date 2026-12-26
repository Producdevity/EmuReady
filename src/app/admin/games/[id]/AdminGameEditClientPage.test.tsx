import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus, Role } from '@orm'
import AdminGameEditClientPage from './AdminGameEditClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => '/admin/games/game',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/app/games/[id]/useGameReports', () => ({
  useGameReports: () => ({ browser: {}, isUntested: false }),
}))
vi.mock('@/app/listings/ReportList', () => ({ ReportList: () => null }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const gameId = '00000000-0000-4000-a000-000000000001'
const systemId = '00000000-0000-4000-a000-000000000002'
const update = vi.fn<(input: unknown) => unknown>()

async function show() {
  render(
    <ConfirmDialogProvider>
      <AdminGameEditClientPage gameId={gameId} />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'viewer', role: Role.ADMIN, permissions: [] }),
        'systems.get': () => [{ id: systemId, name: 'Nintendo GameCube', key: 'gamecube' }],
        'emulators.get': () => ({ emulators: [], pagination: { total: 0 } }),
        'games.byId': () => ({
          id: gameId,
          title: 'Pikmin',
          status: ApprovalStatus.APPROVED,
          systemId,
          system: { id: systemId, name: 'Nintendo GameCube', key: 'gamecube', emulators: [] },
          imageUrl: 'https://media.rawg.io/pikmin.jpg',
          boxartUrl: null,
          bannerUrl: null,
          isErotic: false,
        }),
        'games.update': update,
      }),
    },
  )
  return screen.findByRole('textbox', { name: /^Title/ })
}

beforeEach(() => {
  update.mockReset().mockReturnValue({})
})

describe('editing a game', () => {
  it('counts the changes and undoes them', async () => {
    const title = await show()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()

    await userEvent.type(title, ' 2')
    await userEvent.click(screen.getByRole('switch', { name: /^Adult content/ }))
    expect(screen.getByText('2 changes')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(title).toHaveValue('Pikmin')
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  it('saves the game', async () => {
    const title = await show()
    await userEvent.type(title, ' 2')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ id: gameId, title: 'Pikmin 2', systemId, isErotic: false }),
      ),
    )
  })

  it('does not save without a title', async () => {
    const title = await show()
    await userEvent.clear(title)
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(title).toHaveAttribute('aria-invalid', 'true'))
    expect(update).not.toHaveBeenCalled()
  })
})
