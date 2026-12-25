import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ReportReason, ReportStatus, Role } from '@orm'
import AdminReportsClientPage from './AdminReportsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const flagId = '00000000-0000-4000-a000-000000000001'
const report = {
  id: '00000000-0000-4000-a000-000000000002',
  game: { title: 'Elden Ring' },
  emulator: { name: 'Eden' },
  author: { id: '00000000-0000-4000-a000-000000000003', name: 'LunaPad' },
}
const flag = {
  id: flagId,
  reason: ReportReason.SPAM,
  status: ReportStatus.PENDING,
  description: 'Sent twice',
  reviewNotes: null,
  reviewedAt: null,
  reviewedBy: null,
  createdAt: new Date('2026-12-23T10:00:00Z'),
  reportedBy: { id: 'reporter', name: 'tarn', email: 'tarn@example.com' },
}
const brand = { name: 'Brand' }
const pagination = { total: 1, pages: 1, page: 1, limit: 20 }
const handheld = vi.fn<(input: unknown) => unknown>()
const pc = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

function show(query: string, permissions: string[] = [PERMISSIONS.MANAGE_USER_BANS]) {
  window.history.replaceState(null, '', `/admin/reports${query}`)
  render(
    <ConfirmDialogProvider>
      <AdminReportsClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'moderator', role: Role.MODERATOR, permissions }),
        'listingReports.get': handheld,
        'pcListingReports.get': pc,
        'listingReports.getUserReportStats': () => ({ totalReports: 3, reportedListingsCount: 2 }),
        'listingReports.updateStatus': update,
        'listingReports.delete': remove,
      }),
    },
  )
}

beforeEach(() => {
  handheld.mockReset().mockReturnValue({
    reports: [{ ...flag, listing: { ...report, device: { brand, modelName: 'Odin 2' } } }],
    pagination,
  })
  pc.mockReset().mockReturnValue({
    reports: [
      { ...flag, pcListing: { ...report, cpu: { brand, modelName: 'Ryzen 7' }, gpu: null } },
    ],
    pagination,
  })
  update.mockReset().mockReturnValue({ id: flagId, status: ReportStatus.RESOLVED })
  remove.mockReset().mockReturnValue({ id: flagId })
})

describe('flagged reports', () => {
  it('opens PC reports when the link asks for them', async () => {
    show('?type=pc&search=Elden+Ring')

    expect(await screen.findByText('Brand Ryzen 7 / Integrated Graphics')).toBeInTheDocument()
    expect(pc).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Elden Ring' }))
    expect(handheld).not.toHaveBeenCalled()
  })

  it('opens handheld reports by default', async () => {
    show('')

    expect(await screen.findByText('Brand Odin 2')).toBeInTheDocument()
    expect(await screen.findByText('tarn@example.com')).toBeInTheDocument()
    expect(pc).not.toHaveBeenCalled()
  })

  it('saves a status with a note', async () => {
    const user = userEvent.setup()
    show('')

    await user.click(await screen.findByRole('radio', { name: 'Resolved' }))
    await user.type(screen.getByLabelText('Review note'), 'Report deleted')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        id: flagId,
        status: ReportStatus.RESOLVED,
        reviewNotes: 'Report deleted',
      }),
    )
  })

  it('deletes a flag only after confirmation', async () => {
    const user = userEvent.setup()
    show('')

    await user.click(await screen.findByRole('button', { name: 'Delete flag' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Delete flag' }))

    await waitFor(() => expect(remove).toHaveBeenCalledWith({ id: flagId }))
  })

  it('only shows the flag without the permission to manage it', async () => {
    show('', [])

    expect(await screen.findByText('Sent twice')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete flag' })).not.toBeInTheDocument()
  })
})
