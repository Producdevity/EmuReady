import { act, render, screen } from '@testing-library/react'
import { type PropsWithChildren, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { ApprovalStatus } from '@orm'
import { GameDetailsPage } from './GameDetailsPage'

const gameId = '00000000-0000-4000-a000-000000000001'
const notSent = Promise.resolve(null)

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ isLoaded: false, user: null }) }))
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ push: vi.fn() }),
  notFound: () => {
    throw new Error('not found')
  },
}))
vi.mock('@/app/listings/ReportList', () => ({
  ReportList: (props: { header: ReactNode }) => props.header,
}))
vi.mock('@/features/reports/game-reports/client/GameAnswer', () => ({ GameAnswer: () => null }))
vi.mock('./components/SimilarGames', () => ({ SimilarGames: () => null }))
vi.mock('@/features/reports/game-reports/client/AddGameReportButton', () => ({
  AddGameReportButton: () => null,
}))

const byId = vi.fn(() => ({
  id: gameId,
  title: 'Metroid Prime',
  isErotic: false,
  status: ApprovalStatus.APPROVED,
  submittedBy: null,
  submitter: null,
  system: { id: 'system-1', name: 'GameCube' },
}))

const facets = vi.fn(() => ({ handheld: { total: 1, devices: [] }, pc: { total: 0 } }))
const firstPage = vi.fn(() => ({ type: 'handheld', reports: [], pagination: { pages: 1 } }))

it('asks for the game, its filters and its first reports together, before Clerk has loaded', async () => {
  const ApiWrapper = createApiWrapper({
    'games.byId': byId,
    'gameReports.facets': facets,
    'reportBrowse.reports': firstPage,
  })
  render(<GameDetailsPage gameId={gameId} firstPage={notSent} />, {
    wrapper: (props: PropsWithChildren) => <ApiWrapper>{props.children}</ApiWrapper>,
  })
  expect(byId).toHaveBeenCalledOnce()
  expect(facets).toHaveBeenCalledOnce()
  expect(firstPage).toHaveBeenCalledOnce()

  expect(await screen.findByRole('heading', { name: /Metroid Prime/ })).toBeInTheDocument()
  expect(byId).toHaveBeenCalledOnce()
})

it('shows the title and system that the server knows while the game loads', async () => {
  const game = Promise.withResolvers<ReturnType<typeof byId>>()
  render(
    <GameDetailsPage
      gameId={gameId}
      firstPage={notSent}
      preview={{ title: 'Metroid Prime', cover: '/cover.png', systemName: 'GameCube' }}
    />,
    {
      wrapper: createApiWrapper({
        'games.byId': () => game.promise,
        'gameReports.facets': facets,
        'reportBrowse.reports': firstPage,
      }),
    },
  )
  expect(screen.getByRole('heading', { name: 'Metroid Prime' })).toBeInTheDocument()
  expect(screen.getByText('GameCube')).toBeInTheDocument()

  game.resolve(byId())
  expect(await screen.findByRole('link', { name: 'GameCube' })).toBeInTheDocument()
})

it('keeps the game when it cannot be loaded again', async () => {
  let isFailing = false
  const queryClient = createTestQueryClient()
  render(<GameDetailsPage gameId={gameId} firstPage={notSent} />, {
    wrapper: createApiWrapper(
      {
        'games.byId': () => {
          if (isFailing) throw new Error('No connection')
          return byId()
        },
        'gameReports.facets': facets,
        'reportBrowse.reports': firstPage,
      },
      queryClient,
    ),
  })
  await screen.findByRole('heading', { name: /Metroid Prime/ })

  isFailing = true
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: [['games', 'byId']] })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(queryClient.isFetching()).toBe(0)
  expect(screen.getByRole('heading', { name: /Metroid Prime/ })).toBeInTheDocument()
  expect(screen.queryByText('The game could not be loaded')).not.toBeInTheDocument()
})
