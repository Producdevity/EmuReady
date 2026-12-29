import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { PermissionCategory, Role } from '@orm'
import AdminPermissionsClientPage from './AdminPermissionsClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const assign = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

function permission(id: string, label: string, isSystem: boolean, isModerator: boolean) {
  return {
    id,
    key: id,
    label,
    description: null,
    category: PermissionCategory.CONTENT,
    isSystem,
    roles: {
      USER: false,
      AUTHOR: false,
      DEVELOPER: false,
      MODERATOR: isModerator,
      ADMIN: false,
      SUPER_ADMIN: isModerator,
    },
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/permissions')
  assign.mockResolvedValue({})
  remove.mockResolvedValue({ success: true })
})

async function showPage(permissions: string[] = [PERMISSIONS.MANAGE_PERMISSIONS]) {
  render(
    <ConfirmDialogProvider>
      <AdminPermissionsClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'viewer', role: Role.SUPER_ADMIN, permissions }),
        'permissions.getPermissionMatrix': () => ({
          permissions: [
            permission('edit_games', 'Edit games', true, true),
            permission('delete_games', 'Delete games', false, false),
          ],
          roles: Object.values(Role),
          categories: [PermissionCategory.CONTENT],
        }),
        'permissions.assignPermissionToRole': assign,
        'permissions.removePermissionFromRole': remove,
      }),
    },
  )
  await screen.findByText('Edit games')
}

const switchFor = (name: string) => screen.findByRole('switch', { name })

it('saves nothing until the listed changes are confirmed', async () => {
  await showPage()
  await userEvent.click(await switchFor('Delete games'))
  await userEvent.click(await switchFor('Edit games'))
  expect(screen.getByText('2 changes')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

  const dialog = await screen.findByRole('dialog', { name: 'Save 2 changes?' })
  expect(assign).not.toHaveBeenCalled()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith({ role: Role.MODERATOR, permissionId: 'edit_games' }),
  )
  expect(assign).toHaveBeenCalledWith({ role: Role.MODERATOR, permissionId: 'delete_games' })
  await waitFor(() => expect(screen.queryByText('2 changes')).not.toBeInTheDocument())
})

it('keeps the changes that could not be saved', async () => {
  remove.mockRejectedValue(new Error('No connection'))
  await showPage()
  await userEvent.click(await switchFor('Delete games'))
  await userEvent.click(await switchFor('Edit games'))
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  const dialog = await screen.findByRole('dialog')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByText('No connection')).toBeVisible()
  expect(screen.getByRole('dialog', { name: 'Save 1 change?' })).toBeVisible()
})

it('only shows the permissions to people who cannot change them', async () => {
  await showPage([])
  expect(await switchFor('Delete games')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Add permission' })).not.toBeInTheDocument()
})

it('explains why a permission in use cannot be deleted', async () => {
  window.history.replaceState(null, '', '/admin/permissions?view=list')
  await showPage()
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Edit games' }))
  expect(await screen.findByRole('button', { name: 'Copy key' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
})
