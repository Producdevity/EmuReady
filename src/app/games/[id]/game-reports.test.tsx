import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportList } from '@/app/listings/ReportList'
import { CACHE_DURATIONS } from '@/data/constants'
import storageKeys from '@/data/storageKeys'
import {
  BrowseReportsInputSchema,
  GetReportSummarySchema,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { GameAnswer } from '@/features/reports/game-reports/client/GameAnswer'
import { type GameAnswer as GameAnswerOutput } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-facets.schemas'
import { type ApiAnswers, createApiWrapper, createTestQueryClient } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { getAnswerFilters } from './answer-filters'
import { GameDeviceButton } from './components/GameDeviceButton'
import { useGameReports } from './useGameReports'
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

function facets(handheldTotal: number, pcTotal: number): GameReportFacets {
  return {
    handheld: {
      total: handheldTotal,
      devices:
        handheldTotal === 0
          ? []
          : [
              { id: odinId, socId: snapdragonId, count: handheldTotal - 1 },
              { id: deckId, socId: null, count: 1 },
            ],
    },
    pc: { total: pcTotal },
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

const NO_RATINGS = [0, 0, 0, 0, 0, 0, 0, 0]
const newestAt = new Date(2024, 0, 11)

function answer(overrides: Partial<GameAnswerOutput> = {}): GameAnswerOutput {
  return {
    device: { id: odinId, name: 'AYN Odin 2', chip: 'Snapdragon 8 Gen 2' },
    scope: 'device',
    verdict: {
      rank: 1,
      label: 'Perfect',
      count: 3,
      total: 5,
      ratings: [3, 2, 0, 0, 0, 0, 0, 0],
      newestAt,
    },
    allDevices: { rank: 2, label: 'Great', count: 80, total: 192, ratings: NO_RATINGS, newestAt },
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

function reportPage(total = 0) {
  return (input: unknown) => {
    const { filters, page, limit } = BrowseReportsInputSchema.parse(input)
    return {
      type: filters.type,
      reports: [],
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        page,
        offset: 0,
        limit,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  }
}

function TestPage() {
  const { browser, isUntested } = useGameReports(gameId)
  return (
    <>
      <GameDeviceButton browser={browser} />
      <GameAnswer gameId={gameId} filters={getAnswerFilters(browser)} />
      {isUntested ? 'No reports yet.' : <ReportList browser={browser} isEmbedded />}
    </>
  )
}

function renderGameReports(answers: ApiAnswers, search = '', queryClient = appQueryClient()) {
  window.history.replaceState(null, '', `/games/${gameId}${search}`)
  const ApiWrapper = createApiWrapper(
    {
      'performanceScales.get': () => SCALES,
      'gameReports.answer': () => null,
      'reportBrowse.reports': reportPage(),
      'reportBrowse.summary': (input: unknown) => {
        const { filters } = GetReportSummarySchema.parse(input)
        const handheld = [0, 42, 0, 0, 0, 0, 0, 0]
        const pc = [0, 7, 0, 0, 0, 0, 0, 0]
        return filters.type === 'pc'
          ? { ratings: pc, otherType: handheld, sameChip: null }
          : { ratings: handheld, otherType: pc, sameChip: null }
      },
      'reportBrowse.optionTotals': () => ({ options: {}, memorySizes: [] }),
      'reportBrowse.filterChanges': () => [],
      'reportBrowse.selected': () => ({ options: {}, settings: [] }),
      ...answers,
    },
    queryClient,
  )
  return render(<TestPage />, {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider>
        <ApiWrapper>{props.children}</ApiWrapper>
      </UrlProvider>
    ),
  })
}

describe('the reports of a game', () => {
  beforeEach(() => {
    user.isSignedIn = false
  })

  it('shows the totals of both kinds of reports', async () => {
    renderGameReports({ 'gameReports.facets': () => facets(42, 7) })

    // The column of a wide screen and the page of a phone each have the tabs.
    const [handheld] = await screen.findAllByRole('tab', { name: /Handheld\s*42/ })
    expect(handheld).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByRole('tab', { name: /PC\s*7/ })).not.toHaveLength(0)
  })

  it.each(['handheld', 'pc'] as const)(
    'loads the first %s page together with the totals, once',
    async (type) => {
      const facetsAnswer = Promise.withResolvers<GameReportFacets>()
      const list = vi.fn(reportPage(3))
      renderGameReports(
        { 'gameReports.facets': () => facetsAnswer.promise, 'reportBrowse.reports': list },
        type === 'pc' ? '?reports=pc' : '',
      )

      await waitFor(() => expect(list).toHaveBeenCalledOnce())
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ filters: expect.objectContaining({ gameId, type }) }),
      )
      facetsAnswer.resolve(facets(3, 3))
      expect(
        await screen.findByRole('heading', { name: /^3 (Handheld|PC) Reports$/ }),
      ).toBeInTheDocument()
      expect(list).toHaveBeenCalledOnce()
    },
  )

  it('opens on PC Reports when the game has only those', async () => {
    renderGameReports({ 'gameReports.facets': () => facets(0, 3) })

    await waitFor(() =>
      expect(screen.getAllByRole('tab', { name: /PC/ })[0]).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    )
  })

  it('starts with the saved chips when the viewer asked for that and the game has reports on them', async () => {
    user.isSignedIn = true
    const list = vi.fn(reportPage(10))
    renderGameReports({
      'gameReports.facets': () => facets(10, 0),
      'reportBrowse.reports': list,
      'reportBrowse.selected': () => ({
        options: { socIds: [{ id: snapdragonId, name: 'Snapdragon 8 Gen 2', detail: null }] },
        settings: [],
      }),
      'users.me': () => null,
      'userPreferences.get': () => ({
        devicePreferences: [],
        socPreferences: [{ socId: snapdragonId }],
        defaultToUserDevices: false,
        defaultToUserSocs: true,
      }),
    })

    await waitFor(() =>
      expect(new URLSearchParams(window.location.search).get('socIds')).toBe(snapdragonId),
    )
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ filters: expect.objectContaining({ socIds: [snapdragonId] }) }),
      ),
    )
  })

  it('moves an address past the last page to the last page', async () => {
    const list = vi.fn(reportPage(40))
    renderGameReports(
      { 'gameReports.facets': () => facets(40, 0), 'reportBrowse.reports': list },
      '?page=5',
    )

    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })))
    expect(window.location.search).toBe('?page=2')
  })

  it.each([
    { address: '?sort=performance', sort: 'rating', sortDirection: 'asc' },
    { address: '?sort=successRate', sort: 'helpful', sortDirection: 'desc' },
    { address: '?sort=newest', sort: 'date', sortDirection: 'desc' },
  ])('keeps the order of an older address, $address', async ({ address, sort, sortDirection }) => {
    const list = vi.fn(reportPage(3))
    renderGameReports(
      { 'gameReports.facets': () => facets(3, 0), 'reportBrowse.reports': list },
      address,
    )

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ sort, sortDirection })),
    )
  })

  it('says that a game without reports is untested, with one button for the first report', async () => {
    renderGameReports({ 'gameReports.facets': () => facets(0, 0) })

    expect(await screen.findByText('Untested')).toBeVisible()
    expect(screen.getByText('No Compatibility Reports for this game.')).toBeVisible()
    expect(screen.getByText('No reports yet.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Add report' })).toHaveAttribute(
      'href',
      `/listings/new?gameId=${gameId}`,
    )
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('leads from the empty kind of report to the other one', async () => {
    renderGameReports({ 'gameReports.facets': () => facets(4, 0) }, '?reports=pc')

    expect(await screen.findByText('No PC Reports for this game.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'View 4 Handheld Reports' }))
    await waitFor(() => expect(window.location.search).toBe('?reports=handheld'))
  })
})

describe('GameAnswer', () => {
  beforeEach(() => {
    user.isSignedIn = false
    window.localStorage.clear()
  })

  const page = {
    'gameReports.facets': () => facets(10, 0),
    'reportBrowse.selected': () => ({
      options: {
        deviceIds: [{ id: odinId, name: 'AYN Odin 2', detail: null }],
        emulatorIds: [{ id: edenId, name: 'Eden', detail: null }],
      },
      settings: [],
    }),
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
    expect(await screen.findByRole('button', { name: 'Results from AYN Odin 2' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Show only Eden' }))
    await waitFor(() =>
      expect(new URLSearchParams(window.location.search).get('emulatorIds')).toBe(edenId),
    )
    expect(await screen.findByRole('button', { name: 'Show all emulators' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'All devices: Great, 192 reports' }))
    await waitFor(() => expect(window.location.search).not.toContain('deviceIds'))
  })

  describe('with two saved devices', () => {
    const saved = {
      ...page,
      'devices.getByIds': () => [],
      'users.me': () => null,
      'userPreferences.get': () => ({
        devicePreferences: [
          { device: { id: deckId, modelName: 'Steam Deck', brand: { name: 'Valve' } } },
          { device: { id: odinId, modelName: 'Odin 2', brand: { name: 'AYN' } } },
        ],
        socPreferences: [],
        defaultToUserDevices: false,
        defaultToUserSocs: false,
      }),
    }

    beforeEach(() => {
      user.isSignedIn = true
      window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(deckId))
    })

    it('asks for the chosen device, also when the other one has more reports', async () => {
      const read = vi.fn((_input: unknown) =>
        answer({
          device: { id: deckId, name: 'Valve Steam Deck', chip: 'Snapdragon 8 Gen 2' },
          scope: 'chip',
          emulator: { ...answer().emulator, scope: 'all', isBest: false },
        }),
      )
      renderGameReports({ ...saved, 'gameReports.answer': read })

      expect(
        await screen.findByRole('heading', { name: 'On Snapdragon 8 Gen 2, the same chip' }),
      ).toBeVisible()
      expect(screen.getByText('No reports on Valve Steam Deck.')).toBeVisible()
      expect(
        screen.getByRole('heading', { name: 'Most reported emulator on all devices' }),
      ).toBeVisible()
      expect(read).toHaveBeenCalledExactlyOnceWith({ gameId, type: 'handheld', deviceId: deckId })
    })

    it('changes the device without touching a list of all reports', async () => {
      const read = vi.fn((_input: unknown) => answer())
      renderGameReports({ ...saved, 'gameReports.answer': read })

      fireEvent.click(await screen.findByRole('button', { name: 'Results from Valve Steam Deck' }))
      fireEvent.click(await screen.findByRole('option', { name: 'AYN Odin 2' }))

      await waitFor(() =>
        expect(read).toHaveBeenLastCalledWith({ gameId, type: 'handheld', deviceId: odinId }),
      )
      expect(window.location.search).not.toContain('deviceIds')
    })

    it('moves the filter along when the list shows one device', async () => {
      renderGameReports({ ...saved, 'gameReports.answer': () => answer() }, `?deviceIds=${odinId}`)

      fireEvent.click(await screen.findByRole('button', { name: 'Results from AYN Odin 2' }))
      fireEvent.click(await screen.findByRole('option', { name: 'Valve Steam Deck' }))

      await waitFor(() =>
        expect(new URLSearchParams(window.location.search).get('deviceIds')).toBe(deckId),
      )
    })
  })

  it('has no device button for PC Reports', async () => {
    renderGameReports({ 'gameReports.facets': () => facets(4, 4) }, '?reports=pc')

    expect(await screen.findAllByRole('tab', { name: /PC/, selected: true })).not.toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Choose your device' })).toBeNull()
  })
})
