import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { type UserBanWithDetails } from '@/app/admin/user-bans/types'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import BanDetailsModal from './BanDetailsModal'

const createdAt = new Date('2026-01-01')

const ban = {
  id: 'ban-1',
  userId: 'user-1',
  reason: 'Spam',
  notes: null,
  isActive: true,
  bannedAt: createdAt,
  expiresAt: null,
  unbannedAt: null,
  bannedById: 'moderator-1',
  unbannedById: null,
  votesNullified: false,
  createdAt,
  updatedAt: createdAt,
  user: {
    id: 'user-1',
    name: 'Ana',
    email: 'ana@example.com',
    profileImage: null,
    role: Role.USER,
    createdAt,
  },
  bannedBy: { id: 'moderator-1', name: 'Moderator', email: 'moderator@example.com' },
  unbannedBy: null,
} satisfies UserBanWithDetails

it('sends the unban notes when the ban is lifted', async () => {
  const user = userEvent.setup()
  const lift = vi.fn().mockResolvedValue(ban)
  const onClose = vi.fn()
  render(
    <ConfirmDialogProvider>
      <BanDetailsModal isOpen onClose={onClose} ban={ban} />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'userBans.getUserReports': () => ({ listingReports: [], pcListingReports: [] }),
        'userBans.lift': lift,
      }),
    },
  )

  await user.type(screen.getByRole('textbox', { name: 'Unban Notes (optional)' }), 'Appeal granted')
  await user.click(screen.getByRole('button', { name: 'Lift Ban' }))
  const confirmation = await screen.findByRole('alertdialog', { name: 'Lift this ban?' })
  await user.click(within(confirmation).getByRole('button', { name: 'Lift Ban' }))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(lift).toHaveBeenCalledWith({ id: ban.id, notes: 'Appeal granted' })
})
