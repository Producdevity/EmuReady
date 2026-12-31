import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { BrowseReportsInputSchema } from '@/features/reports/browse/shared/report-browse.schemas'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { UrlProvider } from '@/test/navigation'
import { PERMISSIONS } from '@/utils/permission-system'
import { PcOs } from '@orm'
import { ReportsPage } from './ReportsPage'

const push = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ push }),
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'clerk-user' }, isSignedIn: true, isLoaded: true }),
}))

const NO_FIRST_PAGE = Promise.resolve(null)

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const brand = { id: id(9), name: 'Brand' }
const SCALES = [
  'Perfect',
  'Great',
  'Playable',
  'Poor',
  'Ingame',
  'Intro',
  'Loadable',
  'Nothing',
].map((label, index) => ({ id: index + 11, rank: index + 1, label, description: null }))
const emptyRatings = [0, 0, 0, 0, 0, 0, 0, 0]

const report = {
  id: id(1),
  createdAt: new Date('2026-12-01T10:00:00Z'),
  game: {
    id: id(5),
    title: 'Test Game',
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    system: { id: id(6), name: 'Nintendo Switch', key: null },
  },
  emulator: { id: id(2), name: 'Eden', logo: null },
  emulatorVersion: '0.4.1',
  performance: { id: 1, rank: 1, label: 'Perfect', description: 'Runs without problems' },
  author: { id: id(4), name: 'Report Author', isBanned: false },
  upVotes: 3,
  totalVotes: 4,
  _count: { comments: 0 },
  userVote: true,
  isVerifiedDeveloper: false,
  developerVerifications: [
    {
      id: id(8),
      verifiedAt: new Date('2026-12-02T10:00:00Z'),
      developer: { id: id(8), name: 'Eden Developer' },
    },
  ],
}

const kinds = [
  {
    type: 'handheld' as const,
    title: '1 Handheld Report',
    report: {
      ...report,
      device: { id: id(3), modelName: 'Odin 2', brand, soc: { id: id(7), name: 'Snapdragon' } },
    },
    hardware: ['Brand Odin 2', 'Snapdragon'],
    hardwareQuery: `deviceIds=${id(3)}`,
    hardwareInput: { deviceIds: [id(3)] },
    noHardware: { deviceIds: [] },
    reportHref: `/listings/${id(1)}`,
    otherTab: /^PC/,
    otherHref: `/pc-listings?emulatorIds=${id(2)}`,
    addLink: 'Add a Handheld Report',
    addHref: '/listings/new',
  },
  {
    type: 'pc' as const,
    title: '1 PC Report',
    report: {
      ...report,
      cpu: { id: id(3), modelName: 'Ryzen 7', brand },
      gpu: null,
      memorySize: 32,
      os: PcOs.LINUX,
      osVersion: 'Bazzite',
    },
    hardware: ['Integrated Graphics', 'Brand Ryzen 7'],
    hardwareQuery: `os=${PcOs.LINUX},AMIGA&minMemory=16`,
    hardwareInput: { os: [PcOs.LINUX], minMemory: 16 },
    noHardware: { os: [], minMemory: null },
    reportHref: `/pc-listings/${id(1)}`,
    otherTab: /^Handheld/,
    otherHref: `/listings?emulatorIds=${id(2)}`,
    addLink: 'Add a PC Report',
    addHref: '/pc-listings/new',
  },
]

function mockScreen(isWide: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    Object.assign(new EventTarget(), {
      matches: isWide,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }),
  )
}

describe.each(kinds)('$type report list', (kind) => {
  const list = vi.fn<(input: unknown) => unknown>()
  let permissions: string[] = []

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    mockScreen(true)
    push.mockReset()
    permissions = []
    list.mockReset().mockReturnValue(answer([kind.report]))
  })

  function answer(reports: unknown[], total = reports.length) {
    return {
      type: kind.type,
      reports,
      pagination: {
        total,
        pages: Math.ceil(total / 25),
        page: 1,
        offset: 0,
        limit: 25,
        hasNextPage: total > 25,
        hasPreviousPage: false,
      },
    }
  }

  function openPage(query = '') {
    window.history.replaceState(null, '', `/reports${query && `?${query}`}`)
    const ApiWrapper = createApiWrapper({
      'reportBrowse.reports': list,
      'reportBrowse.summary': () => ({
        ratings: [1, 0, 0, 0, 0, 0, 0, 0],
        otherType: emptyRatings,
        sameChip: null,
      }),
      'reportBrowse.optionTotals': () => ({ options: {}, memorySizes: [8, 16, 32] }),
      'reportBrowse.selected': () => ({
        options: {
          emulatorIds: [{ id: id(2), name: 'Eden', detail: null }],
          deviceIds: [{ id: id(3), name: 'Brand Odin 2', detail: 'Snapdragon' }],
          os: [{ id: PcOs.LINUX, name: 'Linux', detail: null }],
        },
        settings: [],
      }),
      'reportBrowse.filterChanges': () => [{ change: 'emulatorIds', reportCount: 12 }],
      'performanceScales.get': () => SCALES,
      'pcListings.presets.get': () => [],
      'userPreferences.get': () => ({ devicePreferences: [], socPreferences: [] }),
      'users.me': () => ({ permissions }),
      'bookmarks.getBulkStatuses': () => ({ statuses: {} }),
    })
    render(<ReportsPage type={kind.type} firstPage={NO_FIRST_PAGE} />, {
      wrapper: (props: PropsWithChildren) => (
        <ApiWrapper>
          <UrlProvider>{props.children}</UrlProvider>
        </ApiWrapper>
      ),
    })
  }

  function lastInput() {
    return BrowseReportsInputSchema.parse(list.mock.lastCall?.[0])
  }

  async function findRow() {
    const link = await screen.findByRole('link', { name: 'Test Game' })
    const row = link.closest('tr')
    if (!row) throw new Error('The report row is missing')
    return row
  }

  it('shows the hardware, the author, the votes and a link to the report', async () => {
    openPage()
    const row = await findRow()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(kind.title)
    for (const text of kind.hardware) expect(within(row).getByText(text)).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Report Author' })).toHaveAttribute(
      'href',
      `/users/${id(4)}`,
    )
    expect(within(row).getByText('3 of 4')).toBeInTheDocument()
    expect(within(row).getByText('You voted helpful')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Test Game' })).toHaveAttribute(
      'href',
      kind.reportHref,
    )
  })

  it('offers to edit a report only to those who may edit all of them', async () => {
    permissions = [PERMISSIONS.EDIT_ANY_LISTING]
    openPage()

    expect(await screen.findByRole('link', { name: 'Edit report' })).toHaveAttribute(
      'href',
      `/admin${kind.reportHref}/edit`,
    )
  })

  it('queries the filters in the address and drops unknown values', async () => {
    openPage(`emulatorIds=${id(2)}&${kind.hardwareQuery}&sort=notASort&page=2.5`)
    await findRow()

    expect(lastInput()).toMatchObject({
      filters: { emulatorIds: [id(2)], ...kind.hardwareInput },
      sort: 'date',
      sortDirection: 'desc',
    })
  })

  it('clears every filter at once', async () => {
    const user = userEvent.setup()
    openPage(`emulatorIds=${id(2)}&${kind.hardwareQuery}`)
    await findRow()

    const heading = screen.getByRole('heading', { level: 1 }).parentElement
    if (!heading) throw new Error('The page heading is missing')
    const [clearButton] = within(heading).getAllByRole('button', { name: 'Clear all' })
    await user.click(clearButton)

    await waitFor(() =>
      expect(lastInput().filters).toMatchObject({ emulatorIds: [], ...kind.noHardware }),
    )
    await waitFor(() => expect(window.location.search).not.toContain(id(2)))
  })

  it('offers to add a report inside the message when there are none', async () => {
    list.mockReturnValue(answer([]))
    openPage()

    const message = (await screen.findByRole('heading', { name: 'No reports yet' })).closest(
      '.rounded-card',
    )
    const link = screen.getByRole('link', { name: kind.addLink })
    expect(link).toHaveAttribute('href', kind.addHref)
    expect(message).toContainElement(link)
  })

  it('switches the type above the reports on a phone', async () => {
    mockScreen(false)
    openPage()

    const heading = await screen.findByRole('heading', { level: 1, name: kind.title })
    const tabs = screen
      .getAllByRole('tab', { name: kind.otherTab })
      .filter((tab) => !tab.closest('aside'))
    expect(tabs).toHaveLength(1)
    expect(tabs[0].compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('keeps the emulator when the other type is opened', async () => {
    const user = userEvent.setup()
    openPage(`emulatorIds=${id(2)}&${kind.hardwareQuery}`)
    await findRow()

    await user.click(screen.getByRole('tab', { name: kind.otherTab }))

    expect(push).toHaveBeenCalledExactlyOnceWith(kind.otherHref)
  })

  it('shows at most eight columns and remembers them', async () => {
    const user = userEvent.setup()
    openPage()
    await findRow()

    await user.click(screen.getByRole('button', { name: 'Columns' }))
    const menu = await screen.findByRole('dialog', { name: 'Columns' })
    await user.click(within(menu).getByRole('checkbox', { name: 'System' }))

    expect(within(menu).getByText('Columns, 7 of 7')).toBeInTheDocument()
    expect(within(menu).getByRole('checkbox', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('columnheader', { name: 'System', hidden: true })).toBeInTheDocument()
  })

  it.runIf(kind.type === 'pc')(
    'names the operating system when it is the only filter',
    async () => {
      openPage(`os=${PcOs.LINUX}`)
      await findRow()

      expect(await screen.findByRole('button', { name: 'Clear Operating system' })).toBeVisible()
      expect(screen.getByRole('button', { name: /^Operating system.*Linux/ })).toBeVisible()
    },
  )

  if (kind.type === 'handheld') {
    describe('shared by both report types', () => {
      it('names the developer who verified a report and explains its rating', async () => {
        const user = userEvent.setup()
        openPage()
        const row = await findRow()

        await user.hover(within(row).getByRole('link', { name: 'Verified by a developer of Eden' }))
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Eden Developer')

        await user.hover(within(row).getByRole('link', { name: 'Perfect' }))
        await waitFor(() =>
          expect(screen.getByRole('tooltip')).toHaveTextContent('Runs without problems'),
        )
      })

      it('hides the filters and remembers it', async () => {
        const user = userEvent.setup()
        openPage()
        await findRow()
        expect(screen.queryByRole('link', { name: 'Edit report' })).toBeNull()

        await user.click(screen.getByRole('button', { name: 'Hide filters' }))

        expect(window.localStorage.getItem(storageKeys.reportFilters.isColumnHidden)).toBe('true')
        await user.click(screen.getByRole('button', { name: 'Show filters' }))
        expect(screen.queryByRole('button', { name: 'Show filters' })).toBeNull()
      })

      it('shows the votes, the author and every order on a phone', async () => {
        mockScreen(false)
        openPage()
        const card = (await screen.findByRole('link', { name: 'Test Game' })).closest('li')
        if (!card) throw new Error('The report card is missing')

        expect(within(card).getByText('Nintendo Switch, Eden')).toBeVisible()
        expect(within(card).getByRole('link', { name: 'Report Author' })).toBeVisible()
        expect(within(card).getByText('You voted helpful')).toBeInTheDocument()

        pickChoice(screen.getByRole('combobox', { name: /^Sort/ }), 'Game, Z to A')
        await waitFor(() =>
          expect(lastInput()).toMatchObject({ sort: 'game', sortDirection: 'desc' }),
        )
      })

      it('shows the ratings of an older address one by one, and removes them', async () => {
        const user = userEvent.setup()
        openPage('performanceIds=[11,14]')
        await waitFor(() => expect(lastInput().filters.ratings).toEqual([1, 4]))
        expect(
          await within(screen.getByRole('region', { name: 'Rating' })).findByText(
            'Perfect or Poor',
          ),
        ).toBeVisible()
        expect(window.location.search).toBe('?ratings=1,4')

        await user.click(screen.getByRole('button', { name: 'Clear Rating' }))

        await waitFor(() => expect(lastInput().filters.ratings).toEqual([]))
        expect(window.location.search).toBe('')
      })

      it('sorts by a column and turns the order around', async () => {
        const user = userEvent.setup()
        openPage()
        await findRow()

        await user.click(screen.getByRole('button', { name: 'Game' }))
        await waitFor(() =>
          expect(lastInput()).toMatchObject({ sort: 'game', sortDirection: 'asc' }),
        )
        expect(screen.getByRole('columnheader', { name: 'Game' })).toHaveAttribute(
          'aria-sort',
          'ascending',
        )

        await user.click(screen.getByRole('button', { name: 'Game' }))
        await waitFor(() =>
          expect(lastInput()).toMatchObject({ sort: 'game', sortDirection: 'desc' }),
        )
      })

      it('opens another page', async () => {
        const user = userEvent.setup()
        list.mockReturnValue(answer([kind.report], 60))
        openPage()
        await findRow()
        expect(screen.getByText('1 to 25 of 60')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Go to page 3' }))

        await waitFor(() => expect(lastInput().page).toBe(3))
        expect(window.location.search).toContain('page=3')
      })

      it('offers what finds reports when none match', async () => {
        const user = userEvent.setup()
        list.mockReturnValue(answer([]))
        openPage(`emulatorIds=${id(2)}`)

        await user.click(await screen.findByRole('button', { name: /12 reports/ }))

        await waitFor(() => expect(lastInput().filters.emulatorIds).toEqual([]))
      })

      it('says so when the reports cannot be loaded, and loads them again', async () => {
        const user = userEvent.setup()
        list.mockImplementationOnce(() => {
          throw new Error('Database unavailable')
        })
        openPage()

        await user.click(await screen.findByRole('button', { name: 'Try again' }))

        expect(await findRow()).toBeInTheDocument()
      })
    })
  }
})
