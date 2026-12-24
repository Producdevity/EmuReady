import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CACHE_DURATIONS } from '@/data/constants'
import {
  GetGameHandheldReportsSchema,
  type GameReportFacets,
} from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { GameReports } from './GameReports'
import type * as Clerk from '@clerk/nextjs'

const user = vi.hoisted(() => ({ isLoaded: true, isSignedIn: false }))

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => user,
}))

const gameId = '00000000-0000-4000-a000-000000000001'
const odinId = '00000000-0000-4000-b000-000000000001'
const deckId = '00000000-0000-4000-b000-000000000002'
const snapdragonId = '00000000-0000-4000-b000-000000000003'

const SCALES = [
  { id: 11, label: 'Perfect', rank: 1, description: null },
  { id: 12, label: 'Great', rank: 2, description: null },
  { id: 13, label: 'Playable', rank: 3, description: null },
]

function ratings(total: number) {
  return total === 0 ? [] : [{ id: 12, label: 'Great', rank: 2, count: total }]
}

function facets(handheldTotal: number, pcTotal: number): GameReportFacets {
  return {
    handheld: {
      total: handheldTotal,
      devices:
        handheldTotal === 0
          ? []
          : [
              {
                id: odinId,
                modelName: 'Odin 2',
                brand: { name: 'AYN' },
                soc: { id: snapdragonId, name: 'Snapdragon 8 Gen 2' },
                count: handheldTotal - 1,
              },
              { id: deckId, modelName: 'Deck', brand: { name: 'Valve' }, soc: null, count: 1 },
            ],
      emulators: [],
      performance: ratings(handheldTotal),
    },
    pc: {
      total: pcTotal,
      cpus: [],
      gpus: [],
      integratedGraphicsCount: 0,
      os: [],
      emulators: [],
      performance: ratings(pcTotal),
    },
  }
}

/** Like the app's client, which keeps fresh data instead of refetching it on mount. */
function appQueryClient() {
  const queryClient = createTestQueryClient()
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, staleTime: CACHE_DURATIONS.SHORT },
  })
  return queryClient
}

const emptyPage = {
  items: [],
  pagination: {
    total: 0,
    pages: 0,
    page: 1,
    offset: 0,
    limit: 20,
    hasNextPage: false,
    hasPreviousPage: false,
  },
}

function renderGameReports(
  answers: Parameters<typeof createApiWrapper>[0],
  search = '',
  queryClient = createTestQueryClient(),
) {
  window.history.replaceState(null, '', `/games/${gameId}${search}`)
  const ApiWrapper = createApiWrapper(
    { 'performanceScales.get': () => SCALES, ...answers },
    queryClient,
  )
  return render(<GameReports gameId={gameId} canEdit={false} />, {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider>
        <ApiWrapper>{props.children}</ApiWrapper>
      </UrlProvider>
    ),
  })
}

describe('GameReports', () => {
  beforeEach(() => {
    user.isSignedIn = false
  })

  it('shows the real totals of both report types', async () => {
    renderGameReports({
      'gameReports.facets': () => facets(42, 7),
      'gameReports.handheld': () => emptyPage,
    })

    expect(await screen.findByRole('tab', { name: /Handheld\s*42/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tab', { name: /PC\s*7/ })).toBeInTheDocument()
  })

  it.each(['handheld', 'pc'] as const)(
    'loads the first %s page together with the facets, once',
    async (type) => {
      const facetsAnswer = Promise.withResolvers<GameReportFacets>()
      const list = vi.fn(() => emptyPage)
      renderGameReports(
        {
          'gameReports.facets': () => facetsAnswer.promise,
          [`gameReports.${type}`]: list,
        },
        type === 'pc' ? '?reports=pc' : '',
        appQueryClient(),
      )

      await waitFor(() => expect(list).toHaveBeenCalledOnce())
      facetsAnswer.resolve(facets(3, 3))
      expect(
        await screen.findByRole('heading', { name: /^3 (Handheld|PC) Reports$/ }),
      ).toBeInTheDocument()
      expect(list).toHaveBeenCalledOnce()
    },
  )

  it('opens on PC Reports when the game has only those', async () => {
    const pc = vi.fn(() => emptyPage)
    renderGameReports({ 'gameReports.facets': () => facets(0, 3), 'gameReports.pc': pc })

    expect(await screen.findByRole('tab', { name: /PC/ })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(pc).toHaveBeenCalled())
  })

  it('filters to the saved devices, matched by device or SoC, when the viewer asked for that', async () => {
    user.isSignedIn = true
    const handheld = vi.fn((_input: unknown) => emptyPage)
    renderGameReports({
      'gameReports.facets': () => facets(10, 0),
      'gameReports.handheld': handheld,
      'userPreferences.get': () => ({
        devicePreferences: [],
        socPreferences: [{ socId: snapdragonId }],
        defaultToUserDevices: false,
        defaultToUserSocs: true,
      }),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Filters (1)' }))
    expect(screen.getByRole('switch', { name: /My devices/ })).toBeChecked()
    await waitFor(() =>
      expect(handheld).toHaveBeenLastCalledWith(expect.objectContaining({ deviceIds: [odinId] })),
    )
  })

  it('moves an address past the last page to the last page', async () => {
    const handheld = vi.fn((input: unknown) => ({
      items: [],
      pagination: {
        ...emptyPage.pagination,
        total: 25,
        pages: 2,
        page: GetGameHandheldReportsSchema.parse(input).page,
      },
    }))
    renderGameReports(
      { 'gameReports.facets': () => facets(25, 0), 'gameReports.handheld': handheld },
      '?page=5',
    )

    await waitFor(() =>
      expect(handheld).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })),
    )
    expect(window.location.search).toBe('?page=2')
  })

  it('asks for a first report when none of the saved devices has one', async () => {
    user.isSignedIn = true
    renderGameReports({
      'gameReports.facets': () => facets(10, 0),
      'gameReports.handheld': () => emptyPage,
      'userPreferences.get': () => ({
        devicePreferences: [{ deviceId: '00000000-0000-4000-b000-000000000099' }],
        socPreferences: [],
        defaultToUserDevices: true,
        defaultToUserSocs: false,
      }),
    })

    expect(
      await screen.findByText(/There are no Handheld Reports for this game on your saved devices/),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.queryByRole('switch', { name: /My devices/ })).not.toBeInTheDocument()
  })

  it('shows only reports with the chosen rating or a better one', async () => {
    const handheld = vi.fn((_input: unknown) => emptyPage)
    renderGameReports({
      'gameReports.facets': () => facets(10, 0),
      'gameReports.handheld': handheld,
    })
    const slider = await screen.findByRole('slider', { name: 'Minimum rating' })
    expect(slider).toHaveAttribute('aria-valuetext', 'Any')

    fireEvent.change(slider, { target: { value: '1' } })
    await waitFor(() =>
      expect(handheld).toHaveBeenLastCalledWith(
        expect.objectContaining({ performanceIds: [12, 11] }),
      ),
    )
    expect(slider).toHaveAttribute('aria-valuetext', 'Great')

    fireEvent.change(slider, { target: { value: '0' } })
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('says that a game without reports is untested', async () => {
    renderGameReports({
      'gameReports.facets': () => facets(0, 0),
      'gameReports.handheld': () => emptyPage,
    })

    expect(await screen.findByText('Untested')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add report' })).toHaveAttribute(
      'href',
      `/listings/new?gameId=${gameId}`,
    )
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })
})
