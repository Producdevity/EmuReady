import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminListingsClientPage from '@/app/admin/listings/AdminListingsClientPage'
import AdminPcListingsClientPage from '@/app/admin/pc-listings/AdminPcListingsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs } from '@orm'

vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))

const reportId = '00000000-0000-4000-a000-000000000001'
const emulatorId = '00000000-0000-4000-a000-000000000002'
const brand = { name: 'Brand' }

function managedReport() {
  return {
    id: reportId,
    status: ApprovalStatus.APPROVED,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    author: { name: 'Report Author' },
    game: {
      id: 'game-id',
      title: 'Test Game',
      boxartUrl: null,
      bannerUrl: null,
      imageUrl: null,
      system: { name: 'Nintendo Switch', key: null },
    },
    emulator: { name: 'Eden', logo: null },
    performance: { rank: 1, label: 'Perfect' },
  }
}

const kinds = [
  {
    kind: 'Handheld',
    page: AdminListingsClientPage,
    listPath: 'listings.getAllListings',
    listKey: 'listings',
    statsPath: 'listings.stats',
    deletePath: 'listings.delete',
    report: { ...managedReport(), device: { brand, modelName: 'Odin 2', soc: null } },
    hardware: ['Brand Odin 2'],
    editHref: `/admin/listings/${reportId}/edit`,
    viewHref: `/listings/${reportId}`,
  },
  {
    kind: 'PC',
    page: AdminPcListingsClientPage,
    listPath: 'pcListings.getAll',
    listKey: 'pcListings',
    statsPath: 'pcListings.stats',
    deletePath: 'pcListings.delete',
    report: {
      ...managedReport(),
      cpu: { brand, modelName: 'Ryzen 7' },
      gpu: null,
      memorySize: 32,
      os: PcOs.LINUX,
      osVersion: 'Fedora 41',
    },
    hardware: ['Brand Ryzen 7', 'Integrated Graphics', '32GB RAM'],
    editHref: `/admin/pc-listings/${reportId}/edit`,
    viewHref: `/pc-listings/${reportId}`,
  },
]

describe.each(kinds)('$kind report management', (kind) => {
  const list = vi.fn<(input: unknown) => unknown>()
  const remove = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    window.history.replaceState(null, '', `/admin/manage?emulatorId=${emulatorId}`)
    list.mockReset().mockReturnValue({
      [kind.listKey]: [kind.report],
      pagination: { total: 1, pages: 1, page: 1, limit: 20 },
    })
    remove.mockReset().mockReturnValue({ id: reportId })
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
  })

  function renderPage() {
    const Page = kind.page
    render(
      <ConfirmDialogProvider>
        <Page />
      </ConfirmDialogProvider>,
      {
        wrapper: createApiWrapper({
          [kind.listPath]: list,
          [kind.statsPath]: () => ({ total: 1, approved: 1, pending: 0, rejected: 0 }),
          [kind.deletePath]: remove,
          'emulators.byId': () => ({ id: emulatorId, name: 'Eden' }),
          'systems.get': () => [],
          'users.me': () => ({
            permissions: [PERMISSIONS.EDIT_ANY_LISTING, PERMISSIONS.DELETE_ANY_LISTING],
          }),
        }),
      },
    )
  }

  it('lists the hardware and links to the report and its edit page', async () => {
    renderPage()
    const row = (await screen.findByText('Test Game')).closest('tr')
    if (!row) throw new Error('The report row is missing')

    for (const text of kind.hardware) expect(within(row).getByText(text)).toBeInTheDocument()
    expect(
      await within(row).findByRole('link', { name: 'Edit Compatibility Report' }),
    ).toHaveAttribute('href', kind.editHref)
    expect(within(row).getByRole('link', { name: 'View Compatibility Report' })).toHaveAttribute(
      'href',
      kind.viewHref,
    )
  })

  it('deletes a report after confirmation', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('button', { name: 'Delete Compatibility Report' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: reportId }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Compatibility Report deleted'))
  })

  it('tells the moderator when a delete fails', async () => {
    const user = userEvent.setup()
    remove.mockImplementation(() => {
      throw new Error('Report is locked')
    })
    renderPage()
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('button', { name: 'Delete Compatibility Report' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to delete the Compatibility Report: Report is locked',
      ),
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('searches only once typing has paused', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Test Game')

    await user.type(screen.getByPlaceholderText('Search reports, games, or authors...'), 'Zelda')

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Zelda' })),
    )
    const searches = list.mock.calls.map(([input]) => (input as { search?: string }).search)
    expect(searches.filter((search) => search && search !== 'Zelda')).toEqual([])
  })

  it('shows the emulator filter from the address and can clear it', async () => {
    const user = userEvent.setup()
    renderPage()
    const field = screen.getByRole('combobox', { name: 'Emulator' })

    await waitFor(() => expect(field).toHaveTextContent('Eden'))
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ emulatorFilter: emulatorId }))

    await user.click(screen.getByRole('button', { name: 'Clear Emulator' }))

    expect(field).toHaveTextContent('All emulators')
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ emulatorFilter: emulatorId }),
      ),
    )
  })
})
