import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, ReportReason, ReportStatus, Role } from '@orm'
import AdminReportsClientPage from './AdminReportsClientPage'

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const flagId = '00000000-0000-4000-a000-000000000001'
const report = {
  id: '00000000-0000-4000-a000-000000000002',
  status: ApprovalStatus.APPROVED,
  game: { title: 'Elden Ring', imageUrl: null, boxartUrl: null, bannerUrl: null },
  performance: { id: 1, rank: 2, label: 'Great', description: null },
  notes: 'Holds 60 most of the time.',
  _count: { reports: 1 },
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
const userFlags = vi.fn().mockReturnValue({ flags: [], pagination: { ...pagination, total: 0 } })
const handheld = vi.fn<(input: unknown) => unknown>()
const pc = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

function show(query: string, permissions: string[] = [PERMISSIONS.MANAGE_USER_BANS]) {
  window.history.replaceState(null, '', `/admin/reports${query}`)
  render(
    <UrlProvider>
      <ConfirmDialogProvider>
        <AdminReportsClientPage />
      </ConfirmDialogProvider>
    </UrlProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'moderator', role: Role.MODERATOR, permissions }),
        'userFlags.get': userFlags,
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

    expect(await screen.findByText(/Brand Ryzen 7 \/ Integrated Graphics/)).toBeInTheDocument()
    expect(pc).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Elden Ring' }))
    expect(handheld).not.toHaveBeenCalled()
  })

  it('shows open flags with the flagged Handheld Report beside them', async () => {
    show('')

    const link = await screen.findByRole('link', { name: /Elden Ring/ })
    expect(link).toHaveAttribute('href', `/listings/${report.id}`)
    expect(link).toHaveTextContent('Handheld Report, Brand Odin 2, Eden')
    expect(screen.getByRole('link', { name: 'LunaPad' })).toHaveAttribute(
      'href',
      expect.stringMatching(/users\//),
    )
    expect(screen.getByRole('button', { name: 'Copy the flag ID' })).toHaveTextContent(flagId)
    expect(link).toHaveTextContent('Great')
    expect(screen.getByText('Holds 60 most of the time.')).toBeInTheDocument()
    expect(screen.getByText(/tarn@example.com/)).toBeInTheDocument()
    expect(screen.getByText('Other flags on this report').closest('div')).toHaveTextContent('0')
    expect(handheld).toHaveBeenLastCalledWith(expect.objectContaining({ isOpen: true }))
    expect(pc).not.toHaveBeenCalled()
  })

  it('goes back a page when the last flag of the last page is gone', async () => {
    const reports = [{ ...flag, listing: { ...report, device: { brand, modelName: 'Odin 2' } } }]
    handheld.mockImplementation((input) => {
      const { page } = z.object({ page: z.number() }).parse(input)
      return { reports: page === 1 ? reports : [], pagination: { ...pagination, total: 20, page } }
    })
    show('?page=2')

    expect(await screen.findByText('Sent twice')).toBeInTheDocument()
    expect(window.location.search).toBe('')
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

  it('asks before another flag drops a written note', async () => {
    const user = userEvent.setup()
    const listing = { ...report, device: { brand, modelName: 'Odin 2' } }
    handheld.mockReturnValue({
      reports: [
        { ...flag, listing },
        { ...flag, id: '00000000-0000-4000-a000-0000000000ff', listing },
      ],
      pagination,
    })
    show('')
    await user.type(await screen.findByLabelText('Review note'), 'Asked the author')

    await user.click(screen.getAllByRole('button', { name: /Elden Ring/ })[1])

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Review note')).toHaveValue('Asked the author')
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

it('opens user flags with the search and page from the address', async () => {
  show('?type=users&search=Ada&page=2')
  expect(await screen.findByRole('heading', { name: 'User flags' })).toBeVisible()
  await waitFor(() =>
    expect(userFlags).toHaveBeenCalledWith(expect.objectContaining({ search: 'Ada', page: 2 })),
  )
  expect(handheld).not.toHaveBeenCalled()
  expect(pc).not.toHaveBeenCalled()
})
