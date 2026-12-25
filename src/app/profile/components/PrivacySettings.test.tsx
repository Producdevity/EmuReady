import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PrivacySettings } from './PrivacySettings'

const save = vi.fn()

beforeEach(() => {
  save.mockReset().mockReturnValue({})
})

it('keeps the followers and the followed users apart', async () => {
  render(<PrivacySettings userId="user-1" />, {
    wrapper: createApiWrapper({
      'userPreferences.get': () => ({
        profilePublic: true,
        followersVisible: true,
        followingVisible: false,
      }),
      'userPreferences.update': save,
      'social.getBlockedUsers': () => ({ items: [], pagination: { total: 0 } }),
    }),
  })
  const followers = await screen.findByRole('switch', { name: 'My followers' })
  const following = screen.getByRole('switch', { name: 'Who I follow' })
  expect(followers).toBeChecked()
  expect(followers).toHaveAccessibleDescription(/only you and moderators can see the list/)
  expect(following).not.toBeChecked()

  fireEvent.click(followers)
  expect(followers).not.toBeChecked()
  await waitFor(() => expect(save).toHaveBeenCalledWith({ followersVisible: false }))
})
