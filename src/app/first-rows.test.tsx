import { act } from '@testing-library/react'
import { getQueryKey } from '@trpc/react-query'
import { type PropsWithChildren, type ReactNode, Suspense } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { prerender } from 'react-dom/static'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EmulatorPage } from '@/app/emulators/[name]/components/EmulatorPage'
import { EmulatorsPage } from '@/app/emulators/EmulatorsPage'
import { ReportsPage } from '@/app/listings/ReportsPage'
import storageKeys from '@/data/storageKeys'
import { GamesPage } from '@/features/reports/browse/client/games/GamesPage'
import { readGameList, readReportList } from '@/features/reports/browse/shared/address/list-address'
import { getGamesInput, getReportsInput } from '@/features/reports/browse/shared/list-inputs'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { api } from '@/lib/api'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ push: vi.fn() }),
}))
const account = vi.hoisted(() => ({ isSignedIn: undefined as true | undefined }))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({
    user: undefined,
    isSignedIn: account.isSignedIn,
    isLoaded: account.isSignedIn,
  }),
}))

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const device = { id: id(3), name: 'AYN Odin 2' }
const covers = { imageUrl: null, boxartUrl: null, bannerUrl: null }
const system = { id: id(6), name: 'Nintendo Switch', key: null }
const game = {
  id: id(1),
  title: 'Test Game',
  ...covers,
  system,
  isPending: false,
  rank: 1,
  reportCount: 65,
  otherVerdict: null,
}
const report = {
  id: id(2),
  createdAt: new Date('2026-12-01T10:00:00Z'),
  game: { id: game.id, title: game.title, ...covers, system },
  emulator: { id: id(4), name: 'Eden', logo: null },
  emulatorVersion: null,
  performance: { id: 1, rank: 1, label: 'Perfect', description: null },
  author: { id: id(5), name: 'Report Author', profileImage: null, isBanned: false },
  upVotes: 3,
  totalVotes: 4,
  _count: { comments: 0 },
  userVote: null,
  isVerifiedDeveloper: false,
  developerVerifications: [],
  device: {
    id: device.id,
    modelName: 'Odin 2',
    brand: { id: id(7), name: 'AYN' },
    soc: null,
  },
}
const pagination = {
  total: 1,
  pages: 1,
  page: 1,
  offset: 0,
  limit: 25,
  hasNextPage: false,
  hasPreviousPage: false,
}
const scales = [{ id: 1, rank: 1, label: 'Perfect', description: null }]
const filters = ReportFiltersSchema.parse({ type: 'handheld' })
const address = new URLSearchParams()

const firstGames = Promise.resolve({
  input: getGamesInput({ ...filters, searchTitles: true }, readGameList(address), []),
  data: { games: [game], pagination },
  scales,
})
const firstReports = Promise.resolve({
  input: getReportsInput(filters, readReportList(address, 25)),
  data: { type: 'handheld' as const, reports: [report], pagination },
})

const forSavedDevice = {
  filters: expect.objectContaining({ deviceIds: [device.id] }),
}

const ratings = [30, 20, 10, 0, 0, 0, 0, 0]
const emulator = { id: id(4), name: 'Eden', address: 'eden', logo: null }
const otherEmulator = { id: id(8), name: 'Sudachi', address: 'sudachi', logo: null }
const emulators = {
  emulators: [emulator, otherEmulator].map((entry) => ({
    ...entry,
    systemIds: [system.id],
    reportCount: 60,
    _count: { listings: 60, pcListings: 0 },
  })),
  systems: [
    {
      ...system,
      reportCount: 120,
      allDevices: {
        results: [emulator, otherEmulator].map((entry) => ({ emulatorId: entry.id, ratings })),
        bestGames: [],
      },
      onDevice: { results: [], bestGames: [] },
    },
  ],
}
const emulatorResults = {
  ratings,
  pcReportCount: 0,
  onDevice: null,
  devices: [],
  chips: [],
  alternatives: [],
}
const emulatorRecord = {
  ...emulator,
  description: null,
  officialUrl: null,
  repositoryUrl: null,
  androidGithubRepoUrl: null,
  systems: [system],
}
const firstEmulators = Promise.resolve({ input: {}, data: emulators })
const firstEmulator = Promise.resolve({
  input: { emulatorId: emulator.id },
  results: emulatorResults,
  scales,
})

const lists = [
  {
    name: 'Games',
    page: <GamesPage firstPage={firstGames} />,
    withoutRows: <GamesPage firstPage={Promise.resolve(null)} />,
    data: { games: [game], pagination },
    text: 'Perfect, 65 reports',
    row: '[data-item]',
    savedInput: forSavedDevice,
  },
  {
    name: 'Handheld Reports',
    page: <ReportsPage type="handheld" firstPage={firstReports} />,
    withoutRows: <ReportsPage type="handheld" firstPage={Promise.resolve(null)} />,
    data: { type: 'handheld', reports: [report], pagination },
    text: 'Report Author',
    row: '[data-item]',
    savedInput: forSavedDevice,
  },
  {
    name: 'Emulators',
    page: <EmulatorsPage firstPage={firstEmulators} />,
    withoutRows: <EmulatorsPage firstPage={Promise.resolve(null)} />,
    data: emulators,
    text: 'Sudachi',
    row: '[data-item]',
    savedInput: { deviceId: device.id },
  },
  {
    name: 'an emulator',
    page: <EmulatorPage emulator={emulatorRecord} firstPage={firstEmulator} />,
    withoutRows: <EmulatorPage emulator={emulatorRecord} firstPage={Promise.resolve(null)} />,
    data: emulatorResults,
    text: '50 of 60 reports',
    row: 'strong',
    savedInput: { emulatorId: emulator.id, deviceId: device.id },
  },
]

describe.each(lists)('the rows of $name that come with the page', (list) => {
  const query = vi.fn<(input: unknown) => unknown>()
  const onRecoverableError = vi.fn()
  let root: Root | undefined
  let container: HTMLElement

  beforeEach(() => {
    account.isSignedIn = undefined
    window.localStorage.clear()
    window.history.replaceState(null, '', '/')
    query.mockReset().mockReturnValue(list.data)
    onRecoverableError.mockReset()
    // React warns about each context that the server and the browser render in one process.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    container = document.createElement('div')
    document.body.append(container)
  })

  afterEach(() => {
    act(() => root?.unmount())
    container.remove()
  })

  function wrap(page: ReactNode, viewer?: object) {
    const queryClient = createTestQueryClient()
    if (viewer) queryClient.setQueryData(getQueryKey(api.users.me, undefined, 'query'), viewer)
    queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } })
    const answers = {
      'reportBrowse.games': query,
      'reportBrowse.reports': query,
      'hardwareResults.emulators': query,
      'hardwareResults.emulator': query,
      'reportBrowse.summary': () => ({
        ratings: [65, 0, 0, 0, 0, 0, 0, 0],
        otherType: [0, 0, 0, 0, 0, 0, 0, 0],
        sameChip: null,
      }),
      'reportBrowse.optionTotals': () => ({ options: {}, memorySizes: [] }),
      'reportBrowse.selected': () => ({
        options: { deviceIds: [{ ...device, detail: null }] },
        settings: [],
      }),
      'performanceScales.get': () => scales,
      'userPreferences.get': () => new Promise(() => {}),
    }
    const ApiWrapper = createApiWrapper(answers, queryClient)
    function App(props: PropsWithChildren) {
      return (
        <ApiWrapper>
          <UrlProvider>
            <Suspense>{props.children}</Suspense>
          </UrlProvider>
        </ApiWrapper>
      )
    }
    return <App>{page}</App>
  }

  async function openPage(page: ReactNode, viewer?: object) {
    const { prelude } = await prerender(wrap(page))
    container.innerHTML = await new Response(prelude).text()
    const html = container.textContent
    const row = container.querySelector(list.row)
    await act(async () => {
      root = hydrateRoot(container, wrap(page, viewer), { onRecoverableError })
    })
    return { html, row }
  }

  it('are in the HTML and stay, without a request for them', async () => {
    const { html, row } = await openPage(list.page)

    expect(html).toContain(list.text)
    expect(row).not.toBeNull()
    expect(container.querySelector(list.row)).toBe(row)
    expect(container).toHaveTextContent(list.text)
    expect(query).not.toHaveBeenCalled()
    expect(onRecoverableError).not.toHaveBeenCalled()
  })

  it('stay while the devices of an account load', async () => {
    account.isSignedIn = true
    const { row } = await openPage(list.page)

    expect(row).not.toBeNull()
    expect(container.querySelector(list.row)).toBe(row)
    expect(container).toHaveTextContent(list.text)
    expect(query).not.toHaveBeenCalled()
  })

  it('stay when the account is known before the page starts', async () => {
    const sent = openPage(list.page, {
      id: id(9),
      role: Role.ADMIN,
      permissions: [PERMISSIONS.EDIT_ANY_LISTING],
    })
    account.isSignedIn = true
    const { row } = await sent

    expect(row).not.toBeNull()
    expect(container.querySelector(list.row)).toBe(row)
    expect(onRecoverableError).not.toHaveBeenCalled()
  })

  it('give way to the list for a saved device', async () => {
    window.localStorage.setItem(storageKeys.reportFilters.myDevices, JSON.stringify([device]))
    query.mockReturnValue(new Promise(() => {}))
    await openPage(list.page)

    expect(container).not.toHaveTextContent(list.text)
    await vi.waitFor(() => expect(query).toHaveBeenCalled())
    expect(query.mock.calls).toEqual([[expect.objectContaining(list.savedInput)]])
    expect(container).not.toHaveTextContent(list.text)
  })

  it('are loaded by the browser when the server sent none', async () => {
    const { html } = await openPage(list.withoutRows)

    expect(html).not.toContain(list.text)
    await vi.waitFor(() => expect(container).toHaveTextContent(list.text))
    expect(query).toHaveBeenCalledOnce()
  })
})
