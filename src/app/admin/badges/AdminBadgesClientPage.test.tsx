import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { assert, beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import AdminBadgesClientPage from './AdminBadgesClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

// The form next to the list has its own Delete.
function getBulkDelete(selected: string) {
  return screen
    .getAllByRole('button', { name: 'Delete' })
    .find((button) => button.parentElement?.textContent?.startsWith(selected))
}

const remove = vi.fn<(input: unknown) => unknown>()

const badge = (id: string, name: string, userBadges: number) => ({
  id,
  name,
  description: null,
  color: '#3B82F6',
  icon: null,
  isActive: true,
  createdAt: new Date('2026-12-01T12:00:00Z'),
  creator: { id: 'osei', name: 'Osei', email: 'osei@emuready.test' },
  _count: { userBadges },
})

beforeEach(() => {
  vi.clearAllMocks()
  remove.mockResolvedValue({ success: true })
  window.history.replaceState(null, '', '/admin/badges')
  render(
    <ConfirmDialogProvider>
      <AdminBadgesClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'badges.get': () => ({
          badges: [badge('founder', 'Founder', 12), badge('hunter', 'Bug hunter', 0)],
          pagination: { total: 2, pages: 1, page: 1, limit: 20 },
        }),
        'badges.byId': () => ({
          userBadges: ['unnamed', null].map((giver) => ({
            id: `held-${giver}`,
            user: { id: 'kofi', name: 'Kofi', email: 'kofi@emuready.test' },
            assignedAt: new Date('2026-12-01T12:00:00Z'),
            assignedByUser: giver && {
              id: giver,
              name: null,
              email: 'staff@emuready.test',
            },
          })),
        }),
        'badges.stats': () => ({ total: 2, active: 2, inactive: 0, totalAssignments: 12 }),
        'badges.delete': remove,
      }),
    },
  )
})

it('deletes the selected badges and keeps the ones in use', async () => {
  await screen.findByText('Founder')
  for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box)
  const button = getBulkDelete('2 selected')
  assert(button)
  await userEvent.click(button)
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete 1 badge?' })
  expect(dialog).toHaveTextContent('In use, so not deleted: Founder.')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete 1 badge' }))
  await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 'hunter' }))
})

it('explains why nothing can be deleted', async () => {
  await screen.findByText('Founder')
  await userEvent.click(screen.getAllByRole('checkbox')[0])
  const button = getBulkDelete('1 selected')
  assert(button)
  await userEvent.click(button)
  expect(await screen.findByRole('dialog', { name: 'Founder cannot be deleted' })).toBeVisible()
  expect(remove).not.toHaveBeenCalled()
})

it('says who added a badge and when', async () => {
  expect(await screen.findByText(/Added by Osei/)).toHaveTextContent('Dec 1, 2026')
})

it('says who gave a badge, also without a name', async () => {
  expect(await screen.findByText(/Given by staff@emuready.test/)).toBeInTheDocument()
  expect(screen.getByText(/Given by a deleted account/)).toBeInTheDocument()
})
