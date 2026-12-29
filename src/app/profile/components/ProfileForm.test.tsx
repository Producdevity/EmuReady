import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ProfilePage } from '@/app/profile/ProfilePage'
import { UpdateUserSchema } from '@/features/users/shared/user.schemas'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper, createTestQueryClient } from '@/test/api'
import { type RouterOutput } from '@/types/trpc'
import { Role } from '@orm'
import type * as Clerk from '@clerk/nextjs'

const mocks = vi.hoisted(() => ({
  openUserProfile: vi.fn(),
  user: { id: 'clerk-user', imageUrl: 'https://img.clerk.com/picture' },
  isSignedIn: true,
}))

vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => ({ user: mocks.isSignedIn ? mocks.user : null, isLoaded: true }),
  useClerk: () => ({ openUserProfile: mocks.openUserProfile }),
  SignOutButton: () => null,
  SignInButton: () => null,
  SignUpButton: () => null,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/profile',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const original: RouterOutput['users']['getProfile'] = {
  id: '00000000-0000-4000-a000-000000000001',
  email: 'owner@example.com',
  name: 'Original name',
  bio: 'Original bio',
  profileImage: null,
  role: Role.USER,
  trustScore: 1,
  createdAt: new Date('2026-11-01T12:00:00Z'),
  contributionCount: 0,
}

const noReports = { total: 0, byStatus: { APPROVED: 0, PENDING: 0, REJECTED: 0 } }

let saved: RouterOutput['users']['getProfile']
const updateProfile = vi.fn<(input: unknown) => unknown>()
let queryClient: ReturnType<typeof createTestQueryClient>

function renderProfile(answers: ApiAnswers = {}) {
  render(<ProfilePage />, {
    wrapper: createApiWrapper(
      {
        'users.getProfile': () => saved,
        'users.update': updateProfile,
        'reportHistory.counts': () => ({ handheld: noReports, pc: noReports }),
        'bookmarks.getCounts': () => ({ visibility: 'hidden' }),
        'pcListings.presets.get': () => [],
        ...answers,
      },
      queryClient,
    ),
  })
}

beforeEach(() => {
  mocks.isSignedIn = true
  saved = original
  queryClient = createTestQueryClient()
  updateProfile.mockReset().mockImplementation((input) => {
    const sent = UpdateUserSchema.parse(input)
    saved = { ...saved, name: sent.name?.trim() ?? null, bio: sent.bio ?? null }
    return { success: true, profile: { name: saved.name, bio: saved.bio } }
  })
})

it('keeps what was typed while the profile loads again, and saves what is shown', async () => {
  renderProfile()
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'My draft' } })

  saved = { ...original, name: 'Changed elsewhere', bio: 'Changed elsewhere' }
  await act(() => queryClient.invalidateQueries())
  expect(await screen.findByRole('heading', { name: 'Changed elsewhere' })).toBeInTheDocument()
  expect(screen.getByLabelText('Name')).toHaveValue('My draft')
  expect(screen.getByLabelText('Bio')).toHaveValue('Original bio')

  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(updateProfile).toHaveBeenCalledWith({ name: 'My draft', bio: 'Original bio' }),
  )
})

it('shows the values as they were saved, also when the profile cannot be loaded again', async () => {
  let isFirstLoad = true
  renderProfile({
    'users.getProfile': () => {
      if (!isFirstLoad) throw new Error('Unavailable')
      isFirstLoad = false
      return original
    },
  })
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: '  My name  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Profile saved'))
  expect(screen.getByLabelText('Name')).toHaveValue('My name')
  expect(screen.getByRole('heading', { name: 'My name' })).toBeInTheDocument()
  expect(toast.error).not.toHaveBeenCalled()
})

it('keeps what was typed when it could not be saved', async () => {
  updateProfile.mockImplementation(() => {
    throw new Error('Name is taken')
  })
  renderProfile()
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'My draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Name is taken'))
  expect(screen.getByLabelText('Name')).toHaveValue('My draft')
})

it('offers another try when the profile could not be loaded', async () => {
  let isDown = true
  renderProfile({
    'users.getProfile': () => {
      if (isDown) throw new Error('Unavailable')
      return original
    },
  })
  expect(await screen.findByText('Your profile could not be loaded')).toBeInTheDocument()
  isDown = false
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByLabelText('Name')).toHaveValue('Original name')
})

it('shows the own picture and opens the account window to change it', async () => {
  renderProfile()
  const button = await screen.findByRole('button', { name: 'Change profile picture' })
  expect(button.querySelector('img')).toHaveAttribute('src', 'https://img.clerk.com/picture')
  fireEvent.click(button)
  expect(mocks.openUserProfile).toHaveBeenCalledOnce()
})

it('asks signed-out visitors to sign in', () => {
  mocks.isSignedIn = false
  renderProfile()
  expect(screen.getByText('Sign in to see your profile')).toBeInTheDocument()
})
