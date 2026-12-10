import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import UserRoleModal from './UserRoleModal'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const updateRole = vi.fn<(input: unknown) => unknown>()
const onClose = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

function mount() {
  render(
    <UserRoleModal
      user={{ id: 'user-1', name: 'Alex', email: 'alex@example.com', role: Role.USER }}
      onClose={onClose}
    />,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'admin-1', role: Role.ADMIN }),
        'users.updateRole': updateRole,
      }),
    },
  )
}

function getRole(role: Role) {
  return screen.getByRole('button', { name: role })
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
}

describe('UserRoleModal', () => {
  it('marks the selected role and saves it', async () => {
    updateRole.mockReturnValue({})
    mount()
    expect(getRole(Role.USER)).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(getRole(Role.MODERATOR))

    expect(getRole(Role.USER)).toHaveAttribute('aria-pressed', 'false')
    expect(getRole(Role.MODERATOR)).toHaveAttribute('aria-pressed', 'true')
    save()
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(updateRole).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1', role: Role.MODERATOR })
  })

  it('stays open while saving and keeps the choice when saving fails', async () => {
    const saving = Promise.withResolvers<unknown>()
    updateRole.mockReturnValueOnce(saving.promise)
    mount()
    fireEvent.click(getRole(Role.MODERATOR))
    save()

    await waitFor(() => expect(getRole(Role.MODERATOR)).toBeDisabled())
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('button', { name: 'Close modal' })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => saving.reject(new Error('Not allowed')))
    expect(await screen.findByRole('button', { name: 'Save Changes' })).toBeEnabled()
    expect(getRole(Role.MODERATOR)).toHaveAttribute('aria-pressed', 'true')

    updateRole.mockReturnValueOnce({})
    save()
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  })
})
