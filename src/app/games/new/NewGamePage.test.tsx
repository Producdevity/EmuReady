import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import { beforeEach, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import { type AppRouter } from '@/types/trpc'
import NewGamePage from './NewGamePage'

const SIGN_IN_HEADING = 'Please Sign In to Add a Game'

const clerk = vi.hoisted(() => ({ useUser: vi.fn() }))
vi.mock('@clerk/nextjs', () => ({
  useUser: clerk.useUser,
  SignInButton: () => null,
  SignUpButton: () => null,
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification: () => vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))

const requestedPaths: string[] = []

function renderPage() {
  const unansweredLink: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable(() => {
        requestedPaths.push(op.path)
      })
  const queryClient = new QueryClient()
  render(
    <api.Provider client={api.createClient({ links: [unansweredLink] })} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <NewGamePage />
      </QueryClientProvider>
    </api.Provider>,
  )
}

beforeEach(() => {
  requestedPaths.length = 0
})

it('asks signed-out visitors to sign in', () => {
  clerk.useUser.mockReturnValue({ isLoaded: true, user: null })
  renderPage()

  expect(screen.getByRole('heading', { name: SIGN_IN_HEADING })).toBeInTheDocument()
  expect(requestedPaths).not.toContain('users.me')
})

it('does not ask signed-in users to sign in while their account loads', () => {
  clerk.useUser.mockReturnValue({ isLoaded: true, user: { id: 'user' } })
  renderPage()

  expect(requestedPaths).toContain('users.me')
  expect(screen.queryByRole('heading', { name: SIGN_IN_HEADING })).not.toBeInTheDocument()
})
