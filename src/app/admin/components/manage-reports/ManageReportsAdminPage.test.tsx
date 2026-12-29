import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminListingsClientPage from '@/app/admin/listings/AdminListingsClientPage'
import AdminPcListingsClientPage from '@/app/admin/pc-listings/AdminPcListingsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, ReportDeletionReason } from '@orm'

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
    author: { id: 'author', name: 'Report Author' },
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
    deletion: null as ReportDeletion | null,
  }
}

const kinds = [
  {
    kind: 'Handheld',
    page: AdminListingsClientPage,
    listPath: 'listings.getAll',
    listKey: 'listings',
    statsPath: 'listings.stats',
    router: 'listings',
    report: {
      ...managedReport(),
      device: { brand, modelName: 'Odin 2', soc: { name: 'Snapdragon 8 Gen 2' } },
    },
    hardware: ['Brand Odin 2', 'Snapdragon 8 Gen 2'],
    editHref: `/admin/listings/${reportId}/edit`,
    viewHref: `/listings/${reportId}`,
  },
  {
    kind: 'PC',
    page: AdminPcListingsClientPage,
    listPath: 'pcListings.getAll',
    listKey: 'pcListings',
    statsPath: 'pcListings.stats',
    router: 'pcListings',
    report: {
      ...managedReport(),
      cpu: { brand, modelName: 'Ryzen 7' },
      gpu: null,
      memorySize: 32,
      os: PcOs.LINUX,
      osVersion: 'Fedora 41',
    },
    hardware: ['Integrated Graphics'],
    editHref: `/admin/pc-listings/${reportId}/edit`,
    viewHref: `/pc-listings/${reportId}`,
  },
]

describe.each(kinds)('$kind report management', (kind) => {
  const list = vi.fn<(input: unknown) => unknown>()
  const remove = vi.fn<(input: unknown) => unknown>()
  const restore = vi.fn<(input: unknown) => unknown>()
  const erase = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    window.history.replaceState(null, '', `/admin/manage?emulatorId=${emulatorId}`)
    list.mockReset().mockReturnValue({
      [kind.listKey]: [kind.report],
      pagination: { total: 1, pages: 1, page: 1, limit: 20 },
    })
    remove.mockReset().mockReturnValue({ id: reportId })
    restore.mockReset().mockReturnValue({ id: reportId })
    erase.mockReset().mockReturnValue({ id: reportId })
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
  })

  function renderPage(
    permissions: string[] = [PERMISSIONS.EDIT_ANY_LISTING, PERMISSIONS.DELETE_ANY_LISTING],
    viewerId = 'moderator',
  ) {
    const Page = kind.page
    render(
      <ConfirmDialogProvider>
        <Page />
      </ConfirmDialogProvider>,
      {
        wrapper: createApiWrapper({
          [kind.listPath]: list,
          [kind.statsPath]: () => ({ total: 1, approved: 1, pending: 0, rejected: 0 }),
          [`${kind.router}.delete`]: remove,
          [`${kind.router}.restore`]: restore,
          [`${kind.router}.erase`]: erase,
          'emulators.byId': () => ({ id: emulatorId, name: 'Eden' }),
          'systems.get': () => [],
          'users.me': () => ({ id: viewerId, permissions }),
        }),
      },
    )
  }

  async function openMenu(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Actions for Test Game' }))
  }

  it('lists the hardware and links to the report and its edit page', async () => {
    const user = userEvent.setup()
    renderPage()

    for (const text of kind.hardware) {
      expect(await screen.findByText(text, { exact: false })).toBeInTheDocument()
    }
    await openMenu(user)
    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute('href', kind.editHref)
    expect(screen.getByRole('link', { name: 'View report' })).toHaveAttribute('href', kind.viewHref)
  })

  async function deleteWithReason(user: ReturnType<typeof userEvent.setup>, note?: string) {
    await openMenu(user)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Test Game')).toBeInTheDocument()
    expect(within(dialog).getByText(/The author gets a notification/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeDisabled()
    pickChoice(within(dialog).getByLabelText('Reason'), 'Duplicate')
    if (note) await user.type(within(dialog).getByLabelText('Private note (optional)'), note)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
  }

  it('deletes a report with a reason and a note, and offers to undo it', async () => {
    const user = userEvent.setup()
    renderPage()
    await deleteWithReason(user, 'Same as the other one')

    await waitFor(() =>
      expect(remove).toHaveBeenCalledExactlyOnceWith({
        id: reportId,
        reason: ReportDeletionReason.DUPLICATE,
        note: 'Same as the other one',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(toast.success).toHaveBeenCalledWith(
      'Compatibility Report deleted',
      expect.objectContaining({ action: expect.objectContaining({ label: 'Undo' }) }),
    )

    vi.mocked(toast.success).mock.calls[0]?.[1]?.action?.onClick()
    await waitFor(() => expect(restore).toHaveBeenCalledExactlyOnceWith({ id: reportId }))
  })

  it('keeps the dialog busy until the list no longer shows the deleted report', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Test Game')
    const answer = list.getMockImplementation()?.(undefined)
    const refetch = Promise.withResolvers<unknown>()
    list.mockReturnValue(refetch.promise)
    const fetches = list.mock.calls.length
    await deleteWithReason(user)

    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(fetches))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    expect(toast.success).not.toHaveBeenCalled()

    refetch.resolve(answer)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(remove).toHaveBeenCalledOnce()
    expect(toast.success).toHaveBeenCalledOnce()
  })

  it('promises a notification only when the author gets one', async () => {
    const user = userEvent.setup()
    renderPage(undefined, 'author')
    await openMenu(user)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(await screen.findByLabelText('Reason')).toBeInTheDocument()
    expect(screen.queryByText(/The author gets a notification/)).not.toBeInTheDocument()
  })

  it('tells the moderator when a delete fails and keeps the form open', async () => {
    const user = userEvent.setup()
    remove.mockImplementation(() => {
      throw new Error('Report is locked')
    })
    renderPage()
    await deleteWithReason(user)

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to delete the Compatibility Report: Report is locked',
      ),
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  describe('deleted reports', () => {
    const deletion = {
      deletedAt: new Date('2026-12-20T10:00:00Z'),
      reason: ReportDeletionReason.SPAM,
      note: 'Third time this week',
      deletedBy: { id: 'moderator', name: 'Mod Name' },
      erasedAt: new Date('2027-03-20T10:00:00Z'),
    }

    beforeEach(() => {
      list.mockReturnValue({
        [kind.listKey]: [{ ...kind.report, deletion }],
        pagination: { total: 1, pages: 1, page: 1, limit: 20 },
      })
    })

    it('lists them under the Deleted filter, newest first', async () => {
      renderPage()
      await screen.findByText('Test Game')
      pickChoice(screen.getByLabelText('Status'), 'Deleted')

      await waitFor(() =>
        expect(list).toHaveBeenLastCalledWith(
          expect.objectContaining({
            deletedOnly: true,
            sortField: 'deletedAt',
            sortDirection: 'desc',
          }),
        ),
      )
      expect(await screen.findByText('Note: Third time this week')).toBeInTheDocument()
      expect(screen.getByText(/By Mod Name/)).toBeInTheDocument()
    })

    it('sorts a direct link to deleted reports by when they were deleted', async () => {
      window.history.replaceState(null, '', '/admin/manage?status=DELETED')
      renderPage()
      await screen.findByText('Note: Third time this week')

      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ deletedOnly: true, sortField: 'deletedAt' }),
      )
    })

    it('hides the filter from staff who cannot restore', async () => {
      renderPage([PERMISSIONS.EDIT_ANY_LISTING])
      await screen.findByText('Test Game')
      fireEvent.click(screen.getByLabelText('Status'))

      expect(screen.getAllByRole('option')).not.toHaveLength(0)
      expect(screen.queryByRole('option', { name: 'Deleted' })).not.toBeInTheDocument()
    })

    it('restores a report', async () => {
      const user = userEvent.setup()
      renderPage()
      await openMenu(user)
      expect(screen.queryByRole('button', { name: 'Erase now' })).not.toBeInTheDocument()
      await user.click(await screen.findByRole('button', { name: 'Restore' }))

      await waitFor(() => expect(restore).toHaveBeenCalledExactlyOnceWith({ id: reportId }))
    })

    it('erases a report only after confirmation', async () => {
      const user = userEvent.setup()
      renderPage([PERMISSIONS.DELETE_ANY_LISTING, PERMISSIONS.ERASE_DELETED_CONTENT])
      await openMenu(user)
      await user.click(await screen.findByRole('button', { name: 'Erase now' }))
      const dialog = await screen.findByRole('alertdialog')
      expect(erase).not.toHaveBeenCalled()
      await user.click(within(dialog).getByRole('button', { name: 'Erase' }))

      await waitFor(() => expect(erase).toHaveBeenCalledExactlyOnceWith({ id: reportId }))
    })
  })

  it('searches only once typing has paused', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Test Game')

    await user.type(screen.getByRole('searchbox'), 'Zelda')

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
