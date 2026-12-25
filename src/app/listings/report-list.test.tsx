import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BrowseReportsInputSchema } from '@/features/reports/browse/shared/report-browse.schemas'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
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

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const brand = { id: id(9), name: 'Brand' }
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
  performance: { id: 1, rank: 1, label: 'Perfect', description: null },
  author: { id: id(4), name: 'Report Author', isBanned: false },
  upVotes: 3,
  totalVotes: 4,
  userVote: true,
  isVerifiedDeveloper: false,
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

describe.each(kinds)('$type report list', (kind) => {
  const list = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(new EventTarget(), {
        matches: true,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }),
    )
    push.mockReset()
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
        },
        settings: [],
      }),
      'reportBrowse.filterChanges': () => [{ change: 'emulatorIds', reportCount: 12 }],
      'performanceScales.get': () => [],
      'pcListings.presets.get': () => [],
      'userPreferences.get': () => ({ devicePreferences: [], socPreferences: [] }),
      'bookmarks.getBulkStatuses': () => ({ statuses: {} }),
    })
    render(<ReportsPage type={kind.type} />, {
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
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(new EventTarget(), {
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }),
    )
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

  it('sorts by a column and turns the order around', async () => {
    const user = userEvent.setup()
    openPage()
    await findRow()

    await user.click(screen.getByRole('button', { name: 'Game' }))
    await waitFor(() => expect(lastInput()).toMatchObject({ sort: 'game', sortDirection: 'asc' }))
    expect(screen.getByRole('columnheader', { name: 'Game' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )

    await user.click(screen.getByRole('button', { name: 'Game' }))
    await waitFor(() => expect(lastInput()).toMatchObject({ sort: 'game', sortDirection: 'desc' }))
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
