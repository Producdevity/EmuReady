import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { FollowUserButton } from './FollowUserButton'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/lib/toast', () => ({ default: { error: toast } }))

it.each([false, true])(
  'shows the pending change and rolls back on failure, following %s',
  async (isFollowing) => {
    const answer = Promise.withResolvers<unknown>()
    const mutate = vi.fn(() => answer.promise)
    render(<FollowUserButton userId="user-1" userName="Marlow" isFollowing={isFollowing} />, {
      wrapper: createApiWrapper({ [isFollowing ? 'social.unfollow' : 'social.follow']: mutate }),
    })
    const before = isFollowing ? 'Following Marlow' : 'Follow Marlow'
    const after = isFollowing ? 'Follow Marlow' : 'Following Marlow'
    fireEvent.click(screen.getByRole('button', { name: before }))
    expect(await screen.findByRole('button', { name: after })).toBeDisabled()
    expect(mutate).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' })
    answer.reject(new Error('This user does not allow followers'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('This user does not allow followers'))
    expect(await screen.findByRole('button', { name: before })).toBeEnabled()
  },
)
