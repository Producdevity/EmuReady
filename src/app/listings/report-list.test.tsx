import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ListingsPage } from '@/app/listings/ListingsPage'
import { PcListingsPage } from '@/app/pc-listings/PcListingsPage'
import {
  GetHandheldReportsSchema,
  GetPcReportsSchema,
} from '@/features/reports/list/shared/report-list-query.schemas'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'

const push = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ push, replace: vi.fn() }),
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'clerk-user' }, isSignedIn: true }),
}))

const reportId = '00000000-0000-4000-a000-000000000001'
const emulatorId = '00000000-0000-4000-a000-000000000002'
const deviceId = '00000000-0000-4000-a000-000000000003'
const authorId = '00000000-0000-4000-a000-000000000004'
const brand = { name: 'Brand' }

function listedReport() {
  return {
    id: reportId,
    status: ApprovalStatus.APPROVED,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    successRate: 0.75,
    userVote: true,
    isVerifiedDeveloper: false,
    developerVerifications: [],
    totalVotes: 4,
    game: { title: 'Test Game', system: { name: 'Nintendo Switch', key: null } },
    emulator: { name: 'Eden', logo: null },
    performance: { rank: 1, label: 'Perfect', description: null },
    author: { id: authorId, name: 'Report Author' },
  }
}

const kinds = [
  {
    kind: 'Handheld',
    title: 'Handheld Reports',
    page: ListingsPage,
    listPath: 'listings.get',
    listKey: 'listings',
    schema: GetHandheldReportsSchema,
    report: { ...listedReport(), device: { brand, modelName: 'Odin 2' } },
    hardware: ['Brand Odin 2'],
    hardwareQuery: new URLSearchParams({ deviceIds: JSON.stringify([deviceId]) }),
    hardwareInput: { deviceIds: [deviceId] },
    clearedHardwareInput: { deviceIds: undefined },
    reportHref: `/listings/${reportId}`,
    editHref: `/admin/listings/${reportId}/edit`,
  },
  {
    kind: 'PC',
    title: 'PC Reports',
    page: PcListingsPage,
    listPath: 'pcListings.get',
    listKey: 'pcListings',
    schema: GetPcReportsSchema,
    report: {
      ...listedReport(),
      cpu: { brand, modelName: 'Ryzen 7' },
      gpu: null,
      memorySize: 32,
      os: PcOs.LINUX,
    },
    hardware: ['Brand Ryzen 7', 'Integrated Graphics', '32GB'],
    hardwareQuery: new URLSearchParams({
      os: JSON.stringify([PcOs.LINUX, 'AMIGA']),
      minMemory: '16',
    }),
    hardwareInput: { osFilter: [PcOs.LINUX], memoryMin: 16 },
    clearedHardwareInput: { osFilter: [], memoryMin: undefined },
    reportHref: `/pc-listings/${reportId}`,
    editHref: `/admin/pc-listings/${reportId}/edit`,
  },
]

describe.each(kinds)('$kind report list', (kind) => {
  const list = vi.fn<(input: unknown) => unknown>()
  const emulators = vi.fn(() => ({ emulators: [{ id: emulatorId, name: 'Eden', logo: null }] }))
  let permissions: string[] = []

  beforeEach(() => {
    window.history.replaceState(null, '', '/reports')
    push.mockReset()
    permissions = [PERMISSIONS.EDIT_ANY_LISTING]
    list.mockReset().mockReturnValue({
      [kind.listKey]: [kind.report],
      pagination: { total: 1, pages: 1, page: 1, limit: 10 },
    })
  })

  function openPage(...queries: URLSearchParams[]) {
    const search = new URLSearchParams(queries.flatMap((query) => [...query])).toString()
    window.history.replaceState(null, '', search ? `/reports?${search}` : '/reports')
    const ApiWrapper = createApiWrapper({
      [kind.listPath]: list,
      'users.me': () => ({ role: Role.USER, permissions }),
      'userPreferences.get': () => ({
        defaultToUserDevices: false,
        defaultToUserSocs: false,
        devicePreferences: [],
        socPreferences: [],
      }),
      'systems.get': () => [],
      'emulators.get': emulators,
      'performanceScales.get': () => [],
      'devices.getByIds': () => [{ id: deviceId, brand, modelName: 'Odin 2', soc: null }],
      'bookmarks.getBulkStatuses': () => ({ statuses: {} }),
    })
    const Page = kind.page
    render(<Page />, {
      wrapper: (props: PropsWithChildren) => (
        <ApiWrapper>
          <UrlProvider>{props.children}</UrlProvider>
        </ApiWrapper>
      ),
    })
  }

  function lastInput() {
    return kind.schema.parse(list.mock.lastCall?.[0])
  }

  it('shows the hardware, the author, the viewer vote and the report links', async () => {
    openPage()
    const row = (await screen.findByText('Test Game')).closest('tr')
    if (!row) throw new Error('The report row is missing')

    expect(emulators).toHaveBeenCalledWith(
      expect.objectContaining({ reportType: kind.kind.toLowerCase() }),
    )
    for (const text of kind.hardware) expect(within(row).getByText(text)).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Report Author' })).toHaveAttribute(
      'href',
      `/users/${authorId}`,
    )
    expect(within(row).getByText('You confirmed this report')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'View Compatibility Report' })).toHaveAttribute(
      'href',
      kind.reportHref,
    )
    expect(
      await within(row).findByRole('link', { name: 'Edit Compatibility Report' }),
    ).toHaveAttribute('href', kind.editHref)
  })

  it('offers Edit only to users who may edit any report', async () => {
    permissions = []
    openPage()
    const row = (await screen.findByText('Test Game')).closest('tr')
    if (!row) throw new Error('The report row is missing')

    expect(await screen.findAllByRole('button', { name: 'My Reports' })).not.toHaveLength(0)
    expect(within(row).getByRole('link', { name: 'View Compatibility Report' })).toBeInTheDocument()
    expect(within(row).queryByRole('link', { name: 'Edit Compatibility Report' })).toBeNull()
  })

  it('opens the report when its row is clicked', async () => {
    const user = userEvent.setup()
    openPage()

    await user.click(await screen.findByText('Perfect'))

    expect(push).toHaveBeenCalledExactlyOnceWith(kind.reportHref)
  })

  it('queries the filters in the address and drops unknown values', async () => {
    openPage(
      new URLSearchParams({
        emulatorIds: JSON.stringify([emulatorId]),
        sortField: 'notAField',
        sortDirection: 'sideways',
      }),
      kind.hardwareQuery,
    )
    await screen.findByText('Test Game')

    expect(lastInput()).toMatchObject({ emulatorIds: [emulatorId], ...kind.hardwareInput })
    expect(lastInput().sortField ?? null).toBeNull()
    expect(lastInput().sortDirection ?? null).toBeNull()
  })

  it('clears the shared and hardware filters at once', async () => {
    const user = userEvent.setup()
    openPage(new URLSearchParams({ emulatorIds: JSON.stringify([emulatorId]) }), kind.hardwareQuery)
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('button', { name: 'Clear All' }))

    await waitFor(() => expect(window.location.search).toBe(''))
    await waitFor(() =>
      expect(lastInput()).toMatchObject({ emulatorIds: [], ...kind.clearedHardwareInput }),
    )
  })

  it('clears every filter from the phone filter sheet', async () => {
    const user = userEvent.setup()
    openPage(new URLSearchParams({ emulatorIds: JSON.stringify([emulatorId]) }), kind.hardwareQuery)
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('button', { name: 'Open Filters' }))
    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: 'Clear All' }))

    await waitFor(() => expect(window.location.search).toBe(''))
    await waitFor(() =>
      expect(lastInput()).toMatchObject({ emulatorIds: [], ...kind.clearedHardwareInput }),
    )
  })

  it('says so when no report matches', async () => {
    list.mockReturnValue({
      [kind.listKey]: [],
      pagination: { total: 0, pages: 0, page: 1, limit: 10 },
    })
    openPage()

    expect(await screen.findByText('No reports found matching the criteria.')).toBeInTheDocument()
  })

  it('says so when the reports cannot be loaded', async () => {
    list.mockImplementation(() => {
      throw new Error('Database unavailable')
    })
    openPage()

    expect(await screen.findByText(`Failed to load ${kind.title}.`)).toBeInTheDocument()
  })
})
