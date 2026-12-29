import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import AdminVerifiedDevelopersClientPage from './AdminVerifiedDevelopersClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const list = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(
    null,
    '',
    '/admin/verified-developers?sortField=user.name&sortDirection=asc',
  )
  list.mockResolvedValue({
    verifiedDevelopers: [
      {
        id: 'verification',
        notes: null,
        verifiedAt: new Date('2026-12-01'),
        verifier: null,
        emulator: { id: 'eden', name: 'Eden', logo: null },
        user: {
          id: 'dev',
          name: 'Eden Dev',
          email: 'dev@emuready.test',
          profileImage: null,
          role: Role.DEVELOPER,
        },
      },
    ],
    pagination: { total: 21, pages: 2, page: 1, limit: 20 },
  })
  remove.mockResolvedValue({ message: 'Removed' })
  render(
    <ConfirmDialogProvider>
      <AdminVerifiedDevelopersClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'verifiedDevelopers.getVerifiedDevelopers': list,
        'verifiedDevelopers.totals': () => ({ developers: 17, emulators: 9 }),
        'verifiedDevelopers.removeVerifiedDeveloper': remove,
      }),
    },
  )
})

it('sorts and pages on the server', async () => {
  await screen.findByText('Eden Dev')
  await userEvent.click(screen.getAllByRole('button', { name: /next/i })[0])

  await waitFor(() =>
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, sortField: 'user.name', sortDirection: 'asc' }),
    ),
  )
})

it('removes a developer only after the question', async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Actions for Eden Dev, Eden' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Remove Eden Dev from Eden?' })
  expect(remove).not.toHaveBeenCalled()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Remove developer' }))
  await waitFor(() => expect(remove).toHaveBeenCalledWith({ id: 'verification' }))
})

it('shows how many emulators have a developer', async () => {
  expect(await screen.findByText('17')).toBeInTheDocument()
  expect(screen.getByText('9').closest('li')).toHaveTextContent('9 emulators with a developer')
})
