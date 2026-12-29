import { fireEvent, render, screen } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { type Viewer } from '@/app/users/[id]/user-profile'
import { Role } from '@orm'
import { UserActions } from './UserActions'

const mocks = vi.hoisted(() => ({ isFollowing: false, block: vi.fn() }))
const mutation = vi.hoisted(() => () => ({ mutate: vi.fn(), isPending: false }))

vi.mock('@clerk/nextjs', () => ({
  SignInButton: (props: PropsWithChildren) => props.children,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/features/user-blocks/client/hooks/useUserBlockActions', () => ({
  useUserBlockActions: () => ({ block: mocks.block, isPending: false }),
}))
vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({}),
    social: {
      isFollowing: {
        useQuery: (_input: unknown, options: { enabled: boolean }) => ({
          data: options.enabled ? { isFollowing: mocks.isFollowing } : undefined,
        }),
      },
      getRelationshipStatus: {
        useQuery: () => ({ data: { isFriend: false, pendingRequest: null } }),
      },
      follow: { useMutation: mutation },
      unfollow: { useMutation: mutation },
      removeFollower: { useMutation: mutation },
      sendFriendRequest: { useMutation: mutation },
      respondFriendRequest: { useMutation: mutation },
    },
  },
}))

const user = {
  id: 'user-1',
  name: 'Marlow',
  allowFollows: true,
  allowFriendRequests: true,
}

function getViewer(id: string, role: Role): Viewer {
  return { id, role, name: null, email: null, permissions: [] }
}

function showActions(viewer: Viewer, changes: Partial<typeof user> = {}) {
  render(<UserActions user={{ ...user, ...changes }} viewer={viewer} />)
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
}

beforeEach(() => {
  mocks.isFollowing = false
  mocks.block.mockReset()
})

it('asks a visitor to sign in to follow and offers the link', () => {
  showActions(null)

  expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Sign in to follow', hidden: true }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Block user' })).not.toBeInTheDocument()
})

it('lets another user follow, add and block', () => {
  showActions(getViewer('user-2', Role.USER))

  expect(screen.getByRole('button', { name: 'Follow Marlow', hidden: true })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add friend' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Manage user' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Block user' }))
  expect(mocks.block).toHaveBeenCalledWith({ id: 'user-1', name: 'Marlow' })
})

it('respects a user who accepts no followers and friend requests', () => {
  showActions(getViewer('user-2', Role.USER), { allowFollows: false, allowFriendRequests: false })

  expect(screen.queryByRole('button', { name: /Follow/, hidden: true })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /friend/, hidden: true })).not.toBeInTheDocument()
})

it('still lets a follower of such a user unfollow', () => {
  mocks.isFollowing = true
  showActions(getViewer('user-2', Role.USER), { allowFollows: false })

  expect(
    screen.getByRole('button', { name: 'Following Marlow', pressed: true, hidden: true }),
  ).toBeInTheDocument()
})

it('shows a moderator the way to the user management', () => {
  showActions(getViewer('user-2', Role.MODERATOR))
  expect(screen.getByRole('button', { name: 'Manage user' })).toBeInTheDocument()
})

it('links the own page to the profile', () => {
  showActions(getViewer('user-1', Role.MODERATOR))

  expect(screen.getByRole('link', { name: 'Edit profile', hidden: true })).toHaveAttribute(
    'href',
    '/profile',
  )
  expect(screen.queryByRole('button', { name: 'Manage user' })).not.toBeInTheDocument()
})
