import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import CreateBanModal from './CreateBanModal'

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'clerk-1' } }) }))

it('bans a preselected user who has no display name', async () => {
  const user = userEvent.setup()
  const create = vi.fn().mockResolvedValue({ id: 'ban-1' })
  const onClose = vi.fn()
  render(<CreateBanModal isOpen userId="user-1" onClose={onClose} onSuccess={vi.fn()} />, {
    wrapper: createApiWrapper({
      'users.me': () => ({ role: Role.ADMIN, permissions: [PERMISSIONS.MANAGE_USER_BANS] }),
      'users.getUserById': () => ({ id: 'user-1', name: null, role: Role.USER }),
      'userBans.create': create,
    }),
  })

  expect(await screen.findByText('Unknown')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Select Spam' }))
  await user.click(screen.getByRole('button', { name: 'Ban User Permanently' }))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1', reason: 'Spam' }))
})
