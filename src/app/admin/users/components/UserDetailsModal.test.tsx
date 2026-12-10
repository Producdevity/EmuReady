import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import UserDetailsModal from './UserDetailsModal'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('./UserActivityListingsTab', () => ({ default: () => null }))
vi.mock('./UserEntitlementsPanel', () => ({ default: () => null }))

it('stays open while a trust score adjustment is saved', async () => {
  const saving = Promise.withResolvers<unknown>()
  const onClose = vi.fn()
  render(<UserDetailsModal userId="user-1" isOpen onClose={onClose} />, {
    wrapper: createApiWrapper({
      'users.me': () => ({ id: 'admin-1', role: Role.SUPER_ADMIN }),
      'users.getUserById': () => ({
        id: 'user-1',
        name: 'Alex',
        email: 'alex@example.com',
        role: Role.USER,
        trustScore: 10,
        createdAt: new Date('2026-01-01'),
        userBadges: [],
      }),
      'userBans.checkUserBanStatus': () => ({ isBanned: false }),
      'listingReports.getUserReportStats': () => ({ totalReports: 0, reportedListingsCount: 0 }),
      'bookmarks.getCounts': () => ({ visibility: 'private' }),
      'gameFollows.getGameFollowCount': () => ({ visibility: 'private' }),
      'trust.adjustTrustScore': () => saving.promise,
    }),
  })

  fireEvent.change(await screen.findByLabelText('Reason for trust adjustment'), {
    target: { value: 'Helpful reports' },
  })
  fireEvent.change(screen.getByLabelText('Custom trust adjustment value'), {
    target: { value: '5' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

  await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled())
  expect(screen.queryByRole('button', { name: 'Close modal' })).not.toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => saving.resolve({}))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledOnce()
})
