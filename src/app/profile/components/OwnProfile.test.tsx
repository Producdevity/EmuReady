import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import { OwnProfile } from './OwnProfile'

const redirect = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', () => ({
  redirect,
  useSearchParams: () => new URLSearchParams('tab=admin'),
}))
vi.mock('./ProfileMenu', () => ({ ProfileMenu: () => null }))
vi.mock('./ProfilePart', () => ({ ProfilePart: (props: { id: string }) => props.id }))

function renderProfile(role: Role) {
  render(<OwnProfile />, {
    wrapper: createApiWrapper({ 'users.getProfile': () => ({ id: 'user-1', role }) }),
  })
}

beforeEach(() => {
  redirect.mockReset()
})

it('opens the admin area for the old admin tab', async () => {
  renderProfile(Role.MODERATOR)
  await waitFor(() => expect(redirect).toHaveBeenCalledWith('/admin'))
})

it('shows the profile to a user without access to the admin area', async () => {
  renderProfile(Role.USER)
  expect(await screen.findByText('profile')).toBeInTheDocument()
  expect(redirect).not.toHaveBeenCalled()
})
