import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import FollowListUserRow from './FollowListUserRow'

const user = { id: 'peer', name: 'Alex', profileImage: null, role: 'USER', trustScore: 0 } as const

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))

it('shows the new state while following, and the old one again when it fails', async () => {
  const answer = Promise.withResolvers<unknown>()
  render(<FollowListUserRow user={user} currentUserId="reader" isFollowing={false} />, {
    wrapper: createApiWrapper({ 'social.follow': () => answer.promise }),
  })

  fireEvent.click(screen.getByRole('button', { name: 'Follow' }))
  expect(await screen.findByRole('button', { name: 'Unfollow' })).toBeDisabled()

  answer.reject(new Error('Offline'))
  expect(await screen.findByRole('button', { name: 'Follow' })).toBeEnabled()
})
