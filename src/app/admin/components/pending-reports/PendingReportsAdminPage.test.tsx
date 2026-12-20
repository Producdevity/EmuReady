import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminApprovalsClientPage from '@/app/admin/approvals/AdminApprovalsClientPage'
import PcListingApprovalsClientPage from '@/app/admin/pc-listing-approvals/PcListingApprovalsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))
vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

const reportId = '00000000-0000-4000-a000-000000000001'
const brand = { name: 'Brand' }

function pendingReport() {
  return {
    id: reportId,
    authorId: 'author-id',
    author: { id: 'author-id', name: 'Report Author' },
    game: {
      title: 'Test Game',
      imageUrl: null,
      system: { name: 'Nintendo Switch', key: null },
    },
    emulator: { name: 'Eden', logo: null },
    performance: { rank: 1, label: 'Perfect', description: null },
    notes: null,
    customFieldValues: [],
    createdAt: new Date('2026-12-01T10:00:00Z'),
    authorRiskProfile: null,
    submissionRiskProfile: null,
  }
}

const kinds = [
  {
    kind: 'Handheld',
    page: AdminApprovalsClientPage,
    router: 'listings',
    pendingPath: 'listings.getPending',
    listKey: 'listings',
    reject: 'listings.rejectListing',
    approve: 'listings.approveListing',
    bulkApprove: 'listings.bulkApproveListing',
    reportKey: 'listingId',
    bulkKey: 'listingIds',
    report: { ...pendingReport(), device: { brand, modelName: 'Odin 2' } },
    hardware: ['Brand Odin 2'],
  },
  {
    kind: 'PC',
    page: PcListingApprovalsClientPage,
    router: 'pcListings',
    pendingPath: 'pcListings.pending',
    listKey: 'pcListings',
    reject: 'pcListings.reject',
    approve: 'pcListings.approve',
    bulkApprove: 'pcListings.bulkApprove',
    reportKey: 'pcListingId',
    bulkKey: 'pcListingIds',
    report: { ...pendingReport(), cpu: { brand, modelName: 'Ryzen 7' }, gpu: null },
    hardware: ['Brand Ryzen 7', 'Integrated Graphics'],
  },
]

describe.each(kinds)('$kind report approvals', (kind) => {
  const reject = vi.fn<(input: unknown) => unknown>()
  const bulkApprove = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    window.history.replaceState(null, '', '/admin/approvals')
    vi.mocked(toast.success).mockReset()
    reject.mockReset().mockReturnValue({ id: reportId, status: 'REJECTED', processedAt: null })
    bulkApprove.mockReset().mockReturnValue({
      success: true,
      approvedCount: 1,
      rejectedCount: 0,
      skippedCount: 0,
      message: 'Approved 1 report from the server',
      hasReportedUsers: false,
    })
  })

  function show() {
    const Page = kind.page
    render(
      <ConfirmDialogProvider>
        <Page />
      </ConfirmDialogProvider>,
      {
        wrapper: createApiWrapper({
          'users.me': () => ({
            id: 'moderator',
            role: Role.MODERATOR,
            permissions: [PERMISSIONS.APPROVE_LISTINGS],
          }),
          [kind.pendingPath]: () => ({
            [kind.listKey]: [kind.report],
            pagination: { total: 1, pages: 1, page: 1, limit: 20 },
          }),
          [`${kind.router}.stats`]: () => ({ total: 1, pending: 1, approved: 0, rejected: 0 }),
          'games.stats': () => ({ pending: 0 }),
          [kind.reject]: reject,
          [kind.approve]: () => ({ id: reportId, status: 'REJECTED', processedAt: null }),
          [kind.bulkApprove]: bulkApprove,
        }),
      },
    )
  }

  it('lists pending reports with their hardware', async () => {
    show()

    expect(await screen.findByRole('link', { name: 'Test Game' })).toBeInTheDocument()
    for (const value of kind.hardware) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
  })

  it('rejects one report with the reason the moderator gives', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: `Reject ${kind.kind} Report` }))
    await user.type(screen.getByPlaceholderText('Reason for rejection...'), 'Wrong emulator')
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }))

    await waitFor(() =>
      expect(reject).toHaveBeenCalledWith({ [kind.reportKey]: reportId, notes: 'Wrong emulator' }),
    )
    expect(toast.success).toHaveBeenCalledWith(`${kind.kind} Report rejected.`)
  })

  it('says so when approving rejects the report because its author is banned', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: `Approve ${kind.kind} Report` }))
    await user.click(screen.getByRole('button', { name: 'Confirm Approval' }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        `${kind.kind} Report rejected automatically because its author is banned.`,
      ),
    )
  })

  it('approves the selected reports and shows the server message', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('checkbox', { name: 'Select Test Game' }))
    await user.click(screen.getByRole('button', { name: /Approve Selected/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Approve Selected' }))

    await waitFor(() => expect(bulkApprove).toHaveBeenCalledWith({ [kind.bulkKey]: [reportId] }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Approved 1 report from the server'),
    )
  })

  it('clears the selection when the search changes the rows on screen', async () => {
    const user = userEvent.setup()
    show()

    const checkbox = await screen.findByRole('checkbox', { name: 'Select Test Game' })
    await user.click(checkbox)
    expect(checkbox).toBeChecked()

    await user.type(screen.getByPlaceholderText(/^Search /), 'Zelda')

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Select Test Game' })).not.toBeChecked(),
    )
  })
})
