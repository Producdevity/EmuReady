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
const otherId = '00000000-0000-4000-a000-000000000002'
const brand = { name: 'Brand' }

/** A decision waits for a few seconds, and is sent at once when the page is left. */
function leavePage() {
  fireEvent(window, new Event('pagehide'))
}

function pendingReport() {
  return {
    id: reportId,
    status: ApprovalStatus.PENDING,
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
    report: {
      ...pendingReport(),
      deviceId: 'device-id',
      device: { id: 'device-id', brand, modelName: 'Odin 2', soc: null },
    },
    hardware: ['Brand Odin 2'],
    noun: REPORT_KINDS.handheld.noun,
    editHref: `/admin/listings/${reportId}/edit`,
  },
  {
    kind: 'PC',
    page: PcListingApprovalsClientPage,
    router: 'pcListings',
    report: {
      ...pendingReport(),
      cpu: { brand, modelName: 'Ryzen 7' },
      cpuId: 'cpu-id',
      gpuId: null,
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

const reject = vi.fn<(input: unknown) => unknown>()
const bulkApprove = vi.fn<(input: unknown) => unknown>()
const approve = vi.fn<(input: unknown) => unknown>()
const pending = vi.fn<(input: unknown) => unknown>()
const bulkReject = vi.fn<(input: unknown) => unknown>()
const autoReject = vi.fn<() => unknown>()

type Kind = (typeof kinds)[number]

function queueOf(kind: Kind, reports: object[]) {
  return {
    [kind.router]: reports,
    pagination: { total: reports.length, pages: 1, page: 1, limit: 20 },
  }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/approvals')
  window.localStorage.clear()
  vi.mocked(toast.success).mockReset()
  vi.mocked(toast.warning).mockReset()
  push.mockReset()
  pending.mockReset()
  approve.mockReset().mockReturnValue({ id: reportId, status: 'APPROVED', processedAt: null })
  reject.mockReset().mockReturnValue({ id: reportId, status: 'REJECTED', processedAt: null })
  bulkReject.mockReset().mockReturnValue({ success: true, rejectedCount: 2, skippedCount: 0 })
  autoReject.mockReset().mockReturnValue({ message: 'Rejected 2 reports' })
  bulkApprove.mockReset().mockReturnValue({
    success: true,
    approvedCount: 1,
    rejectedCount: 0,
    skippedCount: 0,
    message: 'Approved 1 report from the server',
    hasReportedUsers: false,
  })
})

function twoReports(kind: Kind) {
  const other = { ...kind.report, id: otherId, game: { ...kind.report.game, title: 'Other Game' } }
  return [kind.report, other]
}

interface PageOptions {
  reports?: object[]
  permissions?: string[]
  role?: Role
}

function show(
  kind: Kind,
  {
    reports = [kind.report],
    permissions = [PERMISSIONS.APPROVE_LISTINGS],
    role = Role.MODERATOR,
  }: PageOptions = {},
) {
  pending.mockReturnValue(queueOf(kind, reports))
  const Page = kind.page
  render(
    <ConfirmDialogProvider>
      <Page />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({
          id: 'moderator',
          role,
          permissions,
        }),
        [`${kind.router}.getPending`]: pending,
        'reportRatings.counts': () => [],
        'reportRatings.pcCounts': () => [],
        [`${kind.router}.byId`]: () => ({ status: ApprovalStatus.PENDING }),
        [`${kind.router}.stats`]: () => ({ total: 1, pending: 1, approved: 0, rejected: 0 }),
        'games.stats': () => ({ pending: 0 }),
        [`${kind.router}.reject`]: reject,
        [`${kind.router}.approve`]: approve,
        [`${kind.router}.bulkApprove`]: bulkApprove,
        [`${kind.router}.bulkReject`]: bulkReject,
        [`${kind.router}.autoRejectRiskyPreview`]: () => ({
          eligibleCount: 2,
          reviewRiskQueueCount: 3,
        }),
        [`${kind.router}.autoRejectRisky`]: autoReject,
      }),
    },
  )
}

describe.each(kinds)('$kind report approvals', (kind) => {
  it('shows the first report with its hardware next to the list', async () => {
    show(kind)

    expect(await screen.findByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
    for (const value of kind.hardware) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
    expect(screen.queryByText('Check before you approve')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'More for Test Game' }))
    expect(await screen.findByRole('link', { name: 'Edit report' })).toHaveAttribute(
      'href',
      kind.editHref,
    )
  })

  it('rejects with the chosen reason and the note', async () => {
    const user = userEvent.setup()
    show(kind)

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

  it('puts a report back when the decision could not be sent', async () => {
    const user = userEvent.setup()
    approve.mockImplementationOnce(() => {
      throw new Error('No connection')
    })
    show(kind)

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    leavePage()

    const problem = await screen.findByRole('alert')
    expect(problem).toHaveTextContent(
      'Approval not sentTest Game is in the list again. The server did not respond.',
    )
    expect(await screen.findByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    const [sendAgain] = screen.getAllByRole('button', { name: 'Send again' })
    if (sendAgain) await user.click(sendAgain)
    await waitFor(() => expect(approve).toHaveBeenCalledTimes(2))
    expect(approve).toHaveBeenLastCalledWith({ reportId })
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('approves the selected reports together after the time to undo', async () => {
    const user = userEvent.setup()
    show(kind, { reports: twoReports(kind) })

    await user.click(await screen.findByRole('checkbox', { name: 'Select Test Game' }))
    await user.click(screen.getByRole('checkbox', { name: 'Select Other Game' }))
    await user.click(screen.getByRole('button', { name: 'Approve selected' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.keyboard('a')
    await user.click(within(dialog).getByRole('button', { name: `Approve 2 ${kind.noun}s` }))

    expect(toast.success).toHaveBeenCalledExactlyOnceWith('2 reports approved', expect.anything())
    expect(bulkApprove).not.toHaveBeenCalled()
    leavePage()
    await waitFor(() =>
      expect(bulkApprove).toHaveBeenCalledExactlyOnceWith({ reportIds: [reportId, otherId] }),
    )
    expect(approve).not.toHaveBeenCalled()
  })

  it('rejects the selected reports together with one note', async () => {
    const user = userEvent.setup()
    show(kind, { reports: twoReports(kind) })

    await user.click(await screen.findByRole('checkbox', { name: 'Select Test Game' }))
    await user.click(screen.getByRole('checkbox', { name: 'Select Other Game' }))
    await user.click(screen.getByRole('button', { name: 'Reject selected' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'Same text twice')
    await user.click(within(dialog).getByRole('button', { name: /^Reject/ }))

    expect(bulkReject).not.toHaveBeenCalled()
    leavePage()
    await waitFor(() =>
      expect(bulkReject).toHaveBeenCalledExactlyOnceWith({
        reportIds: [reportId, otherId],
        notes: 'Same text twice',
      }),
    )
    expect(reject).not.toHaveBeenCalled()
  })

  it('rejects every report with a high risk only after the question', async () => {
    const user = userEvent.setup()
    show(kind, { role: Role.ADMIN })

    await user.click(await screen.findByRole('radio', { name: /^With a warning/ }))
    await user.click(await screen.findByRole('button', { name: 'Reject 2 reports' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(autoReject).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: `Reject 2 ${kind.noun}s` }))

    await waitFor(() => expect(autoReject).toHaveBeenCalledOnce())
  })
})

describe('report approvals', () => {
  const [kind] = kinds

  it('keeps editing from a developer, who may only approve and reject', async () => {
    show(kind, { permissions: [] })

    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'More for Test Game' }))
    expect(await screen.findByRole('link', { name: 'View report' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit report' })).not.toBeInTheDocument()
  })

  it('rejects with only a note', async () => {
    const user = userEvent.setup()
    show(kind)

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
    show(kind)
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
    show(kind)
    await user.click(await screen.findByRole('button', { name: 'Turn off keyboard shortcuts' }))
    await user.keyboard('a')

    expect(screen.getByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
  })

  it('says before the decision that a report of a banned user gets rejected', async () => {
    const authorRiskProfile = {
      authorId: 'author-id',
      highestSeverity: 'high',
      signals: [
        {
          type: 'ACTIVE_BAN',
          severity: 'high',
          label: 'Active Ban',
          description: 'Banned for: Spam',
        },
      ],
    }
    show(kind, { reports: [{ ...kind.report, authorRiskProfile }] })

    expect(
      await screen.findByText(
        'Approving rejects this report instead, because its author is banned.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve anyway' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'View the other reports of this user' }),
    ).toHaveAttribute('href', '/admin/users/author-id')

    await userEvent.click(screen.getByRole('button', { name: 'Approve anyway' }))
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
      'Test Game rejected, because its author is banned',
      expect.anything(),
    )
  })

  it('shows the warning before a report is approved anyway', async () => {
    const user = userEvent.setup()
    const submissionRiskProfile = {
      highestSeverity: 'high',
      signals: [{ severity: 'high', label: 'New user', description: 'First report' }],
    }
    show(kind, { reports: [{ ...kind.report, submissionRiskProfile }] })

    expect(await screen.findByText('Check before you approve')).toBeInTheDocument()
    expect(screen.getByText('New user').closest('li')).toHaveTextContent('New user. First report')
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve anyway' }))
    leavePage()

    await waitFor(() => expect(approve).toHaveBeenCalledWith({ reportId }))
  })

  it('asks the server for reports with a warning only', async () => {
    const user = userEvent.setup()
    show(kind)

    await user.click(await screen.findByRole('radio', { name: /With a warning/ }))

    await waitFor(() =>
      expect(pending).toHaveBeenLastCalledWith(
        expect.objectContaining({ riskFilter: REVIEW_RISK_FILTERS.RISKY, limit: 20 }),
      ),
    )
  })

  it('counts a decision at once and takes it back with Undo', async () => {
    const user = userEvent.setup()
    show(kind, { permissions: [PERMISSIONS.APPROVE_LISTINGS, PERMISSIONS.VIEW_STATISTICS] })

    expect(await screen.findByRole('radio', { name: 'All 1' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    expect(screen.getByRole('radio', { name: 'All 0' })).toBeInTheDocument()
    await user.keyboard('z')
    expect(screen.getByRole('radio', { name: 'All 1' })).toBeInTheDocument()
  })

  it('does nothing by key while a field has the focus', async () => {
    const user = userEvent.setup()
    show(kind)

    await user.click(await screen.findByRole('checkbox', { name: 'Select Test Game' }))
    await user.keyboard('a')
    expect(screen.getByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
  })

  it('clears the selection when the search changes the rows on screen', async () => {
    const user = userEvent.setup()
    show(kind)

    const checkbox = await screen.findByRole('checkbox', { name: 'Select Test Game' })
    await user.click(checkbox)
    expect(checkbox).toBeChecked()

    await user.type(screen.getByRole('searchbox', { name: 'Search reports' }), 'Zelda')

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Select Test Game' })).not.toBeChecked(),
    )
  })
})
