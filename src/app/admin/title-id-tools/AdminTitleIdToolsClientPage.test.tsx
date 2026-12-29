import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import AdminTitleIdToolsClientPage from './AdminTitleIdToolsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const search = vi.fn<(input: unknown) => unknown>()
const batch = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/title-id-tools')
})

function showPage() {
  render(<AdminTitleIdToolsClientPage />, {
    wrapper: createApiWrapper({
      'titleIdTools.providers': () => ({
        providers: [
          {
            id: 'nintendo_switch',
            label: 'Switch',
            description: 'From tinfoil',
            supportsStats: false,
          },
        ],
      }),
      'titleIdTools.stats': () => null,
      'titleIdTools.search': search,
      'titleIdTools.batchSteamAppIds': batch,
    }),
  })
}

it('finds the title IDs of one game and marks the best', async () => {
  const match = {
    titleId: '0100F2C0115B6000',
    name: 'Tears of the Kingdom',
    normalizedTitle: 'tears of the kingdom',
    region: 'US',
    productCode: null,
    score: 97.4,
    providerId: 'nintendo_switch',
  }
  search.mockResolvedValue({
    results: [match, { ...match, titleId: '0100000000000001', name: 'Kingdom', score: 60 }],
    bestMatch: match,
  })
  showPage()
  await userEvent.type(await screen.findByLabelText('Game'), 'tears')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  expect(await screen.findByText('Best match')).toBeVisible()
  expect(screen.getByText('97%')).toBeVisible()
  expect(search).toHaveBeenCalledWith({
    platformId: 'nintendo_switch',
    gameName: 'tears',
    maxResults: 5,
  })
})

it('asks for a longer name before it searches', async () => {
  showPage()
  await userEvent.type(await screen.findByLabelText('Game'), 't')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(screen.getByLabelText('Game')).toBeInvalid()
  expect(search).not.toHaveBeenCalled()
})

it('looks up a list of Steam games', async () => {
  batch.mockResolvedValue({
    success: true,
    results: [
      {
        game_id: null,
        steam_app_id: '999',
        title: null,
        performance: null,
        emulator: null,
        device: null,
        listing: null,
      },
    ],
    totalRequested: 1,
    totalFound: 0,
    totalNotFound: 1,
  })
  showPage()
  await userEvent.click(screen.getByRole('tab', { name: 'Steam list' }))
  await userEvent.type(await screen.findByLabelText('Steam app IDs'), '999, portal')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  expect(await screen.findByText('No game with this ID')).toBeVisible()
  await waitFor(() =>
    expect(batch).toHaveBeenCalledWith({
      steamAppIds: ['999'],
      emulatorName: undefined,
      maxListingsPerGame: 1,
      showNsfw: false,
      minimal: true,
    }),
  )
})
