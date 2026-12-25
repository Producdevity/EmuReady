import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminApprovalsClientPage from '@/app/admin/approvals/AdminApprovalsClientPage'
import PcListingApprovalsClientPage from '@/app/admin/pc-listing-approvals/PcListingApprovalsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import toast from '@/lib/toast'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'

const { push } = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ replace: vi.fn(), push }),
}))
vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() },
}))

const reportId = '00000000-0000-4000-a000-000000000001'
const brand = { name: 'Brand' }

/** A decision waits for a few seconds, and is sent at once when the page is left. */
function leavePage() {
  fireEvent(window, new Event('beforeunload'))
}

function pendingReport() {
  return {
    id: reportId,
    authorId: 'author-id',
    author: { id: 'author-id', name: 'Report Author' },
    gameId: 'game-id',
    game: {
      id: 'game-id',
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
    reject: 'listings.reject',
    approve: 'listings.approve',
    bulkApprove: 'listings.bulkApprove',
    report: { ...pendingReport(), deviceId: 'device-id', device: { brand, modelName: 'Odin 2' } },
    hardware: ['Brand Odin 2'],
    noun: REPORT_KINDS.handheld.noun,
    editHref: `/admin/listings/${reportId}/edit`,
  },
  {
    kind: 'PC',
    page: PcListingApprovalsClientPage,
    router: 'pcListings',
    pendingPath: 'pcListings.getPending',
    listKey: 'pcListings',
    reject: 'pcListings.reject',
    approve: 'pcListings.approve',
    bulkApprove: 'pcListings.bulkApprove',
    report: {
      ...pendingReport(),
      cpu: { brand, modelName: 'Ryzen 7' },
      gpu: null,
      memorySize: 32,
      os: PcOs.LINUX,
      osVersion: 'Fedora 43',
    },
    hardware: ['Brand Ryzen 7', 'Integrated Graphics', '32 GB, Linux Fedora 43'],
    noun: REPORT_KINDS.pc.noun,
    editHref: `/admin/pc-listings/${reportId}/edit`,
  },
]

describe.each(kinds)('$kind report approvals', (kind) => {
  const reject = vi.fn<(input: unknown) => unknown>()
  const bulkApprove = vi.fn<(input: unknown) => unknown>()
  const approve = vi.fn<(input: unknown) => unknown>()
  const pending = vi.fn<(input: unknown) => unknown>()

  function queueOf(report: object) {
    return {
      [kind.listKey]: [report],
      pagination: { total: 1, pages: 1, page: 1, limit: 20 },
    }
  }

  beforeEach(() => {
    window.history.replaceState(null, '', '/admin/approvals')
    window.localStorage.clear()
    vi.mocked(toast.success).mockReset()
    vi.mocked(toast.warning).mockReset()
    push.mockReset()
    pending.mockReset().mockReturnValue(queueOf(kind.report))
    approve.mockReset().mockReturnValue({ id: reportId, status: 'REJECTED', processedAt: null })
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

  function show(permissions: string[] = [PERMISSIONS.APPROVE_LISTINGS]) {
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
            permissions,
          }),
          [kind.pendingPath]: pending,
          'reportRatings.counts': () => [],
          [`${kind.router}.stats`]: () => ({ total: 1, pending: 1, approved: 0, rejected: 0 }),
          'games.stats': () => ({ pending: 0 }),
          [kind.reject]: reject,
          [kind.approve]: approve,
          [kind.bulkApprove]: bulkApprove,
        }),
      },
    )
  }

  it('shows the first report with its hardware next to the list', async () => {
    show()

    expect(await screen.findByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
    for (const value of kind.hardware) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
    await userEvent.click(screen.getByRole('button', { name: 'More for Test Game' }))
    expect(await screen.findByRole('link', { name: 'Edit report' })).toHaveAttribute(
      'href',
      kind.editHref,
    )
  })

  it('keeps editing from a developer, who may only approve and reject', async () => {
    show([])

    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'More for Test Game' }))
    expect(await screen.findByRole('link', { name: 'View report' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit report' })).not.toBeInTheDocument()
  })

  it('rejects with the chosen reason and the note', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Note for the user, optional' }),
      'It says 1.0',
    )
    await user.click(screen.getByRole('button', { name: 'Missing information' }))

    expect(screen.queryByRole('heading', { name: 'Test Game' })).not.toBeInTheDocument()
    expect(reject).not.toHaveBeenCalled()
    leavePage()
    await waitFor(() =>
      expect(reject).toHaveBeenCalledExactlyOnceWith({
        reportId,
        notes: 'Missing information. It says 1.0',
      }),
    )
  })

  it('rejects with only a note', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Note for the user, optional' }),
      'Wrong emulator',
    )
    await user.click(screen.getByRole('button', { name: 'Reject with only this note' }))
    leavePage()

    await waitFor(() =>
      expect(reject).toHaveBeenCalledExactlyOnceWith({ reportId, notes: 'Wrong emulator' }),
    )
  })

  it('works with the keyboard', async () => {
    const user = userEvent.setup()
    show()
    await screen.findByRole('heading', { name: 'Test Game' })

    await user.keyboard('x')
    expect(screen.getByRole('checkbox', { name: 'Select Test Game' })).toBeChecked()
    await user.keyboard('e')
    expect(push).toHaveBeenCalledExactlyOnceWith(kind.editHref)

    await user.keyboard('a')
    expect(screen.queryByRole('heading', { name: 'Test Game' })).not.toBeInTheDocument()
    await user.keyboard('z')
    expect(await screen.findByRole('heading', { name: 'Test Game' })).toBeInTheDocument()

    await user.keyboard('r1')
    leavePage()
    await waitFor(() => expect(reject).toHaveBeenCalledExactlyOnceWith({ reportId, notes: 'Spam' }))
    expect(approve).not.toHaveBeenCalled()
  })

  it('ignores the keys once they are turned off', async () => {
    const user = userEvent.setup()
    show()
    await user.click(await screen.findByRole('button', { name: 'Turn off keyboard shortcuts' }))
    await user.keyboard('a')

    expect(screen.getByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
  })

  it('says so when approving rejects the report because its author is banned', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    leavePage()

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
        'Test Game was rejected automatically because its author is banned.',
      ),
    )
  })

  it('puts a report back when the decision could not be sent', async () => {
    const user = userEvent.setup()
    approve.mockImplementationOnce(() => {
      throw new Error('No connection')
    })
    show()

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    leavePage()

    const problem = await screen.findByRole('alert')
    expect(problem).toHaveTextContent('Approval not sentTest Game. No connection')
    expect(await screen.findByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send again' }))
    await waitFor(() => expect(approve).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('shows the warning before a report is approved anyway', async () => {
    const user = userEvent.setup()
    approve.mockReturnValue({ id: reportId, status: ApprovalStatus.APPROVED, processedAt: null })
    pending.mockReturnValue(
      queueOf({
        ...kind.report,
        submissionRiskProfile: {
          highestSeverity: 'high',
          signals: [{ severity: 'high', label: 'New user', description: 'First report' }],
        },
      }),
    )
    show()

    expect(await screen.findByText('Check before you approve')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve anyway' }))
    leavePage()

    await waitFor(() => expect(approve).toHaveBeenCalledWith({ reportId }))
  })

  it('asks the server for reports with a warning only', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('radio', { name: /With a warning/ }))

    await waitFor(() =>
      expect(pending).toHaveBeenLastCalledWith(
        expect.objectContaining({ riskFilter: REVIEW_RISK_FILTERS.RISKY, limit: 20 }),
      ),
    )
  })

  it('approves the selected reports and shows the server message', async () => {
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('checkbox', { name: 'Select Test Game' }))
    await user.click(screen.getByRole('button', { name: 'Approve selected' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: `Approve 1 ${kind.noun}` }))

    await waitFor(() => expect(bulkApprove).toHaveBeenCalledWith({ reportIds: [reportId] }))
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

    await user.type(screen.getByRole('searchbox', { name: 'Search reports' }), 'Zelda')

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Select Test Game' })).not.toBeChecked(),
    )
  })
})
