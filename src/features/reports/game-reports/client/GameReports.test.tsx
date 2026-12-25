import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CACHE_DURATIONS } from '@/data/constants'
import { type GameAnswer as GameAnswerOutput } from '@/features/reports/game-reports/shared/game-answer.schemas'
import {
  GetGameHandheldReportsSchema,
  type GameReportFacets,
} from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { GameAnswer } from './GameAnswer'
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
const edenId = '00000000-0000-4000-a000-000000000002'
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

const newestAt = new Date(2024, 0, 11)

function answer(overrides: Partial<GameAnswerOutput> = {}): GameAnswerOutput {
  return {
    device: { id: odinId, name: 'AYN Odin 2', chip: 'Snapdragon 8 Gen 2' },
    scope: 'device',
    verdict: { rank: 1, label: 'Perfect', count: 3, total: 5, newestAt },
    allDevices: { rank: 2, label: 'Great', count: 80, total: 192, newestAt },
    emulator: {
      id: edenId,
      name: 'Eden',
      logo: null,
      good: 25,
      total: 29,
      scope: 'device',
      isBest: true,
    },
    report: {
      id: '00000000-0000-4000-d000-000000000001',
      authorName: 'quietfox',
      hardware: 'AYN Odin 2',
      rating: { rank: 1, label: 'Perfect' },
      settings: [{ label: 'Driver Version', value: 'Turnip 25.3' }],
    },
    ...overrides,
  }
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
    {
      'performanceScales.get': () => SCALES,
      'gameReports.answer': () => null,
      ...answers,
    },
    queryClient,
  )
  return render(
    <>
      <GameAnswer gameId={gameId} />
      <GameReports gameId={gameId} canEdit={false} empty="No reports yet." />
    </>,
    {
      wrapper: (props: PropsWithChildren) => (
        <UrlProvider>
          <ApiWrapper>{props.children}</ApiWrapper>
        </UrlProvider>
      ),
    },
  )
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

  it('shows only reports between the two chosen ratings', async () => {
    const handheld = vi.fn((_input: unknown) => emptyPage)
    renderGameReports({
      'gameReports.facets': () => facets(10, 0),
      'gameReports.handheld': handheld,
    })
    const slider = await screen.findByRole('slider', { name: 'Lowest rating' })
    expect(slider).toHaveAttribute('aria-valuetext', 'Playable')

    fireEvent.change(slider, { target: { value: '1' } })
    await waitFor(() =>
      expect(handheld).toHaveBeenLastCalledWith(
        expect.objectContaining({ performanceIds: [11, 12] }),
      ),
    )
    expect(slider).toHaveAttribute('aria-valuetext', 'Great')

    fireEvent.change(slider, { target: { value: '0' } })
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('says that a game without reports is untested, with one button for the first report', async () => {
    renderGameReports({
      'gameReports.facets': () => facets(0, 0),
      'gameReports.handheld': () => emptyPage,
    })

    expect(await screen.findByText('Untested')).toBeVisible()
    expect(screen.getByText('No Compatibility Reports for this game.')).toBeVisible()
    expect(screen.getByText('No reports yet.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Add report' })).toHaveAttribute(
      'href',
      `/listings/new?gameId=${gameId}`,
    )
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.queryByRole('slider')).toBeNull()
  })

  it('leads from the empty kind of report to the other one', async () => {
    renderGameReports(
      {
        'gameReports.facets': () => facets(4, 0),
        'gameReports.handheld': () => emptyPage,
        'gameReports.pc': () => emptyPage,
      },
      '?reports=pc',
    )

    expect(await screen.findByText('No PC Reports for this game.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'View 4 Handheld Reports' }))
    await waitFor(() => expect(window.location.search).toBe('?reports=handheld'))
  })
})

describe('GameAnswer', () => {
  beforeEach(() => {
    user.isSignedIn = false
  })

  const page = {
    'gameReports.facets': () => facets(10, 0),
    'gameReports.handheld': () => emptyPage,
  }

  it('answers for the device in the address and filters by its best emulator', async () => {
    const read = vi.fn((_input: unknown) => answer())
    renderGameReports({ ...page, 'gameReports.answer': read }, `?deviceIds=${odinId}`)

    expect(await screen.findByRole('heading', { name: 'On AYN Odin 2' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'On AYN Odin 2' }).parentElement).toHaveTextContent(
      '3 of 5 reports, newest Jan 2024',
    )
    expect(screen.getByText('25 of 29 reports Great or better')).toBeVisible()
    expect(screen.getByRole('link', { name: 'View report by quietfox' })).toHaveAttribute(
      'href',
      '/listings/00000000-0000-4000-d000-000000000001',
    )
    expect(read).toHaveBeenCalledWith({ gameId, type: 'handheld', deviceId: odinId })

    fireEvent.click(screen.getByRole('button', { name: 'Show only Eden' }))
    await waitFor(() =>
      expect(new URLSearchParams(window.location.search).get('emulatorIds')).toBe(edenId),
    )
    expect(await screen.findByRole('button', { name: 'Show all emulators' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'All devices: Great, 192 reports' }))
    await waitFor(() => expect(window.location.search).not.toContain('deviceIds'))
  })

  it('asks for the saved device with the most reports and says when it has none', async () => {
    user.isSignedIn = true
    const read = vi.fn((_input: unknown) =>
      answer({
        scope: 'chip',
        emulator: { ...answer().emulator, scope: 'all', isBest: false },
      }),
    )
    renderGameReports({
      ...page,
      'gameReports.answer': read,
      'userPreferences.get': () => ({
        devicePreferences: [
          { device: { id: deckId, modelName: 'Steam Deck', brand: { name: 'Valve' } } },
          { device: { id: odinId, modelName: 'Odin 2', brand: { name: 'AYN' } } },
        ],
        socPreferences: [],
        defaultToUserDevices: false,
        defaultToUserSocs: false,
      }),
    })

    expect(
      await screen.findByRole('heading', { name: 'On Snapdragon 8 Gen 2, the same chip' }),
    ).toBeVisible()
    expect(screen.getByText('No reports on AYN Odin 2.')).toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'Most reported emulator on all devices' }),
    ).toBeVisible()
    expect(read).toHaveBeenCalledExactlyOnceWith({ gameId, type: 'handheld', deviceId: odinId })
  })
})
