import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createApiWrapper, type ApiAnswers } from '@/test/api'
import { Role } from '@orm'
import UserProfilePage from './UserProfilePage'

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'owner' }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/features/user-blocks/client/components/BlockUserButton', () => ({
  BlockUserButton: () => null,
}))

async function showProfile(
  counts: { followers: number | null; following: number | null },
  answers: ApiAnswers = {},
) {
  render(<UserProfilePage />, {
    wrapper: createApiWrapper({
      'users.me': () => null,
      'users.getUserById': () => ({
        name: 'Alex',
        role: Role.USER,
        createdAt: new Date(),
        trustScore: 0,
        filterOptions: { devices: [], emulators: [] },
        _count: { ...counts },
        listings: { items: [], pagination: { pages: 0 } },
      }),
      'gameFollows.getGameFollowCount': () => ({ visibility: 'hidden' }),
      'bookmarks.getCounts': () => ({ visibility: 'hidden' }),
      ...answers,
    }),
  })
  await screen.findByRole('heading', { name: 'Alex' })
}

describe('profile follow buttons', () => {
  it('renders the visible follower count with the profile even when following is hidden', async () => {
    await showProfile({ followers: 1, following: null })
    expect(screen.getByRole('button', { name: '1 follower' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /following/i })).toBeNull()
  })

  it('shows a real zero without adding a placeholder for hidden followers', async () => {
    await showProfile({ followers: null, following: 0 })
    expect(screen.getByRole('button', { name: '0 following' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /follower/i })).toBeNull()
  })

  it('omits both buttons when both lists are hidden', async () => {
    await showProfile({ followers: null, following: null })
    expect(screen.queryByRole('button', { name: /follower|following/i })).toBeNull()
  })

  it('refreshes the profile count after following and unfollowing', async () => {
    const counts = { followers: 1, following: null }
    await showProfile(counts, {
      'users.me': () => ({ id: 'reader', role: Role.USER }),
      'social.isFollowing': () => ({ isFollowing: counts.followers === 2 }),
      'social.follow': () => {
        counts.followers++
        return { success: true }
      },
      'social.unfollow': () => {
        counts.followers--
        return { success: true }
      },
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Follow' }))
    expect(await screen.findByRole('button', { name: '2 followers' })).toBeVisible()
    fireEvent.click(await screen.findByRole('button', { name: 'Following' }))
    expect(await screen.findByRole('button', { name: '1 follower' })).toBeVisible()
  })
})
