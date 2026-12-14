import { render, screen, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus } from '@orm'
import GameDetailsPage from './GameDetailsPage'

const gameId = '00000000-0000-4000-a000-000000000001'
const clerk = vi.hoisted(() => ({ isLoaded: false, user: null }))

vi.mock('@clerk/nextjs', () => ({ useUser: () => clerk }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: gameId }),
  useRouter: () => ({ back: vi.fn() }),
  notFound: () => {
    throw new Error('not found')
  },
}))
vi.mock('@/features/reports/game-reports/client/GameReports', () => ({ GameReports: () => null }))
vi.mock('./components/FollowGameButton', () => ({ default: () => null }))
vi.mock('./components/GameBoxartImage', () => ({ GameBoxartImage: () => null }))
vi.mock('./components/GameEditForm', () => ({ GameEditForm: () => null }))

const byId = vi.fn(() => ({
  id: gameId,
  title: 'Metroid Prime',
  isErotic: false,
  status: ApprovalStatus.APPROVED,
  submittedBy: null,
  submitter: null,
  system: { name: 'GameCube' },
}))

beforeEach(() => {
  clerk.isLoaded = false
  byId.mockClear()
})

it('asks for the game once, after Clerk knows the session', async () => {
  const ApiWrapper = createApiWrapper({ 'games.byId': byId })
  const view = render(<GameDetailsPage />, {
    wrapper: (props: PropsWithChildren) => <ApiWrapper>{props.children}</ApiWrapper>,
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(byId).not.toHaveBeenCalled()

  clerk.isLoaded = true
  view.rerender(<GameDetailsPage />)

  expect(await screen.findByRole('heading', { name: /Metroid Prime/ })).toBeInTheDocument()
  await waitFor(() => expect(byId).toHaveBeenCalledOnce())
})
