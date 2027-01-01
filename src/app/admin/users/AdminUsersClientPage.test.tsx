import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminUser, createViewer, onePage, TEST_USER_ID } from '@/test/admin-users'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import AdminUsersClientPage from './AdminUsersClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const list = vi.fn<(input: unknown) => unknown>()
const updateRole = vi.fn<(input: unknown) => unknown>()
const deleteUser = vi.fn<(input: unknown) => unknown>()

function renderPage({ viewer = createViewer(Role.ADMIN), user = createAdminUser() } = {}) {
  list.mockResolvedValue({ users: [user], pagination: onePage(1) })
  render(<AdminUsersClientPage />, {
    wrapper: createApiWrapper({
      'users.me': () => viewer,
      'users.get': list,
      'users.stats': () => ({
        total: 1,
        byRole: { user: 1, author: 0, developer: 0, moderator: 0, admin: 0, superAdmin: 0 },
        bannedUsers: 0,
      }),
      'users.updateRole': updateRole,
      'users.delete': deleteUser,
    }),
  })
}

async function openMenu(name = 'kofi') {
  await userEvent.click(await screen.findByRole('button', { name: `Actions for ${name}` }))
  return within(await screen.findByRole('dialog', { name: `Actions for ${name}` }))
}

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/users')
  updateRole.mockResolvedValue({ success: true })
  deleteUser.mockResolvedValue({ success: true })
})

it('reads search, role and status from the address', async () => {
  window.history.replaceState(
    null,
    '',
    `/admin/users?search=${TEST_USER_ID}&role=AUTHOR&status=banned`,
  )
  renderPage()

  await screen.findByText('kofi')
  expect(list).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: TEST_USER_ID, role: Role.AUTHOR, isBanned: true }),
  )
})

it('opens the record of a user', async () => {
  renderPage()

  expect(await screen.findByRole('link', { name: /kofi/ })).toHaveAttribute(
    'href',
    `/admin/users/${TEST_USER_ID}`,
  )
})

describe('row actions', () => {
  it('offers only what the viewer may do', async () => {
    renderPage({ viewer: createViewer(Role.MODERATOR, ['manage_user_bans', 'view_user_bans']) })
    const menu = await openMenu()

    expect(menu.getByRole('button', { name: 'Ban user' })).toBeInTheDocument()
    expect(menu.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument()
    for (const name of ['Change role', 'Badges', 'Delete user']) {
      expect(menu.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it.each([
    { reason: 'the same role', user: createAdminUser({ role: Role.ADMIN }) },
    { reason: 'an active ban', user: createAdminUser({ isBanned: true }) },
  ])('does not offer a ban for someone with $reason', async ({ user }) => {
    renderPage({ user })
    const menu = await openMenu()

    expect(menu.queryByRole('button', { name: 'Ban user' })).not.toBeInTheDocument()
  })

  it('offers to delete a super admin only to a super admin', async () => {
    const user = createAdminUser({ role: Role.SUPER_ADMIN })
    renderPage({ viewer: createViewer(Role.ADMIN, ['manage_users']), user })
    const menu = await openMenu()

    expect(menu.queryByRole('button', { name: 'Delete user' })).not.toBeInTheDocument()
    cleanup()

    renderPage({ viewer: createViewer(Role.SUPER_ADMIN), user })
    const superAdminMenu = await openMenu()

    expect(superAdminMenu.getByRole('button', { name: 'Delete user' })).toBeInTheDocument()
  })

  it('saves a role and keeps Super Admin out of reach for an admin', async () => {
    const permissions = ['change_user_roles']
    renderPage({ viewer: createViewer(Role.ADMIN, permissions) })
    const menu = await openMenu()
    await userEvent.click(menu.getByRole('button', { name: 'Change role' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Role of kofi' }))

    expect(dialog.getByRole('radio', { name: 'User' })).toBeChecked()
    expect(dialog.getByRole('radio', { name: 'Super Admin' })).toBeDisabled()
    expect(dialog.getByRole('button', { name: 'Save role' })).toBeDisabled()

    await userEvent.click(dialog.getByRole('radio', { name: 'Moderator' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Save role' }))

    await waitFor(() =>
      expect(updateRole).toHaveBeenCalledWith({ userId: TEST_USER_ID, role: Role.MODERATOR }),
    )
  })

  it('deletes a user only after the name was entered', async () => {
    renderPage()
    const menu = await openMenu()
    await userEvent.click(menu.getByRole('button', { name: 'Delete user' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete the user kofi?' }))
    const confirm = dialog.getByRole('button', { name: 'Delete user' })

    expect(dialog.getByText('86 reports by this user stay without a name.')).toBeInTheDocument()
    expect(confirm).toBeDisabled()
    await userEvent.type(dialog.getByRole('textbox'), 'kofi')
    await userEvent.click(confirm)

    await waitFor(() => expect(deleteUser).toHaveBeenCalledWith({ userId: TEST_USER_ID }))
  })
})
