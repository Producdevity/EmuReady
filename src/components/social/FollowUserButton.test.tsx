import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { FollowUserButton } from './FollowUserButton'

interface MutationOptions {
  onError: (error: Error) => void
  onSettled: () => Promise<void>
}

const mocks = vi.hoisted(() => ({
  follow: vi.fn(),
  unfollow: vi.fn(),
  toast: vi.fn(),
  options: { current: null as MutationOptions | null },
}))

vi.mock('@/lib/toast', () => ({ default: { error: mocks.toast } }))
vi.mock('@/lib/api', () => {
  const query = { invalidate: vi.fn() }
  return {
    api: {
      useUtils: () => ({
        social: {
          isFollowing: query,
          getBulkFollowStatuses: query,
          getFollowCounts: query,
          getFollowing: query,
        },
      }),
      social: {
        follow: {
          useMutation: (options: MutationOptions) => {
            mocks.options.current = options
            return { mutate: mocks.follow, isPending: false }
          },
        },
        unfollow: { useMutation: () => ({ mutate: mocks.unfollow, isPending: false }) },
      },
    },
  }
})

beforeEach(() => vi.clearAllMocks())

it('shows the new state at once and goes back when following fails', async () => {
  render(<FollowUserButton userId="user-1" userName="Marlow" isFollowing={false} />)

  fireEvent.click(screen.getByRole('button', { name: 'Follow Marlow' }))
  expect(mocks.follow).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' })
  expect(screen.getByRole('button', { name: 'Following Marlow' })).toHaveTextContent('Following')

  await act(async () => {
    mocks.options.current?.onError(new Error('This user does not allow followers'))
    await mocks.options.current?.onSettled()
  })
  expect(mocks.toast).toHaveBeenCalledWith('This user does not allow followers')
  expect(screen.getByRole('button', { name: 'Follow Marlow' })).toBeInTheDocument()
})

it('unfollows a followed user', () => {
  render(<FollowUserButton userId="user-1" userName="Marlow" isFollowing />)

  fireEvent.click(screen.getByRole('button', { name: 'Following Marlow' }))
  expect(mocks.unfollow).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' })
})
