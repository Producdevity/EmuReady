'use client'

import { Gamepad2 } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useState } from 'react'
import { BulkRejectDialog } from '@/app/admin/components/BulkRejectDialog'
import { GameCover } from '@/app/admin/components/GameCover'
import { type ReportStats } from '@/app/admin/components/report-stats'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { confirmBulkApproval } from '@/app/admin/utils'
import {
  AdminNotice,
  AdminPage,
  type AdminListQuery,
  type AdminPagination,
  AdminToolbar,
  BulkBar,
  ReviewRiskAutoRejectPanel,
  SplitList,
} from '@/components/admin'
import {
  getHighestReviewRiskSeverity,
  getReviewRiskGroups,
  type OpenReview,
  ReviewReportDialog,
  type ReviewSource,
} from '@/components/compatibility/review'
import {
  Button,
  FilterSelect,
  PerformanceBadge,
  SegmentedControl,
  useConfirmDialog,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { useOpenEntry, useSortSelect } from '@/hooks/admin'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { PendingReportCard } from './PendingReportCard'
import { RiskIcon } from './RiskIcon'
import { type PendingReportsState } from './usePendingReportsState'

type PendingReport = ReviewSource & { id: string }

interface ServerMessage {
  message: string
}

const RISK_SCOPES: Record<ReportType, 'handheld' | 'PC'> = { handheld: 'handheld', pc: 'PC' }

interface Props<TReport extends PendingReport, THardwareSortField extends string> {
  reportType: ReportType
  state: PendingReportsState<THardwareSortField>
  hardwareSorts: readonly { field: THardwareSortField; label: string }[]
  getHardware: (report: TReport) => { label: string; value: string }[]
  /** Facts of other reports that help with the decision. */
  renderContext?: (report: TReport) => ReactNode
  queue: {
    reports: TReport[] | undefined
    pagination?: AdminPagination
    query: AdminListQuery
  }
  stats: ReportStats | undefined
  riskCount: number | undefined
  autoRejectPreview: {
    eligibleCount?: number
    reviewRiskQueueCount?: number
    isPending: boolean
    isError: boolean
  }
  approve: (reportId: string) => Promise<{ status: ApprovalStatus }>
  reject: (reportId: string, notes: string | undefined) => Promise<unknown>
  bulkApprove: (reportIds: string[]) => Promise<ServerMessage>
  bulkReject: (reportIds: string[], notes: string | undefined) => Promise<ServerMessage>
  autoReject: () => Promise<ServerMessage>
  isDeciding: boolean
  isAutoRejecting: boolean
  refresh: () => Promise<unknown>
}

function withCount(label: string, count: number | undefined) {
  return count === undefined ? label : `${label} ${count.toLocaleString('en')}`
}

export function PendingReportsAdminPage<
  TReport extends PendingReport,
  THardwareSortField extends string,
>(props: Props<TReport, THardwareSortField>) {
  const { reportType, state } = props
  const { table, selection } = state
  const { reports, pagination } = props.queue
  const copy = REPORT_KINDS[reportType]
  const { isRiskOnly } = state
  const permissions = state.currentUser?.permissions
  const canViewStatistics = hasPermission(permissions, PERMISSIONS.VIEW_STATISTICS)
  const canEdit = hasPermission(permissions, PERMISSIONS.APPROVE_LISTINGS)
  const canApproveGames = hasPermission(permissions, PERMISSIONS.APPROVE_GAMES)
  const gameStatsQuery = api.games.stats.useQuery(undefined, {
    enabled: canViewStatistics && canApproveGames,
  })
  const pendingGames = gameStatsQuery.data?.pending ?? 0
  const sortSelect = useSortSelect(table, state.sortFields)
  const openEntry = useOpenEntry(reports)
  const [review, setReview] = useState<OpenReview<TReport> | null>(null)
  const [isRejecting, setIsRejecting] = useState(false)
  const [isBulkRunning, setIsBulkRunning] = useState(false)
  const confirm = useConfirmDialog()

  async function run(action: () => Promise<string>, failure: string) {
    const succeeded = await runWithToast(action, failure)
    await props.refresh()
    return succeeded
  }

  async function submitReview({ report, decision }: OpenReview<TReport>, notes?: string) {
    const isApproval = decision === ApprovalStatus.APPROVED
    const succeeded = isApproval
      ? await run(async () => {
          const result = await props.approve(report.id)
          return result.status === ApprovalStatus.REJECTED
            ? `${copy.label} rejected automatically because its author is banned.`
            : `${copy.label} approved.`
        }, `Failed to approve ${copy.noun}`)
      : await run(async () => {
          await props.reject(report.id, notes)
          return `${copy.label} rejected.`
        }, `Failed to reject ${copy.noun}`)
    if (!succeeded) return
    setReview(null)
    openEntry.openNextAfter(report.id)
  }

  function approve(report: TReport) {
    const approval = { report, decision: ApprovalStatus.APPROVED }
    if (getHighestReviewRiskSeverity(getReviewRiskGroups(report))) setReview(approval)
    else void submitReview(approval)
  }

  async function bulkApprove() {
    const confirmed = await confirmBulkApproval(reports ?? [], selection.ids, confirm, copy.noun)
    if (!confirmed) return
    setIsBulkRunning(true)
    const succeeded = await run(
      async () => (await props.bulkApprove(selection.ids)).message,
      `Failed to approve the selected ${copy.noun}s`,
    )
    setIsBulkRunning(false)
    if (succeeded) selection.set([])
  }

  async function bulkReject(notes: string | undefined) {
    setIsBulkRunning(true)
    const succeeded = await run(
      async () => (await props.bulkReject(selection.ids, notes)).message,
      `Failed to reject the selected ${copy.noun}s`,
    )
    setIsBulkRunning(false)
    if (!succeeded) return
    selection.set([])
    setIsRejecting(false)
  }

  async function autoRejectRiskyReports() {
    const eligibleCount = props.autoRejectPreview.eligibleCount ?? 0
    const eligibleLabel = formatCountLabel(copy.noun, eligibleCount)
    const confirmed = await confirm({
      title: `Reject ${eligibleLabel}?`,
      description: `This rejects every pending ${copy.noun} with a high author risk, or with a high submission risk and at least one author warning. Each report gets a note with the reason.`,
      details: [
        { label: 'Will be rejected', value: eligibleLabel, tone: 'danger' },
        {
          label: 'With a warning',
          value: formatCountLabel(copy.noun, props.autoRejectPreview.reviewRiskQueueCount ?? 0),
        },
      ],
      confirmText: `Reject ${eligibleLabel}`,
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    const succeeded = await run(
      async () => (await props.autoReject()).message,
      `Failed to reject ${copy.noun}s with a warning`,
    )
    if (succeeded) selection.set([])
  }

  const sorts = [
    { value: 'createdAt:asc', label: 'Oldest first' },
    { value: 'createdAt:desc', label: 'Newest first' },
    { value: 'game.title:asc', label: 'Game' },
    { value: 'game.system.name:asc', label: 'System' },
    ...props.hardwareSorts.map((sort) => ({ value: `${sort.field}:asc`, label: sort.label })),
    { value: 'author.name:asc', label: 'User' },
    { value: 'emulator.name:asc', label: 'Emulator' },
  ]
  const { current } = openEntry

  return (
    <AdminPage
      title={reportType === 'pc' ? 'PC approvals' : 'Handheld approvals'}
      isHeaderHiddenOnPhone={openEntry.openId !== null}
      facts={
        canViewStatistics
          ? [
              { value: props.stats?.pending, label: 'pending' },
              { value: props.stats?.approved, label: 'approved' },
              { value: props.stats?.rejected, label: 'rejected' },
            ]
          : undefined
      }
      actions={
        <SegmentedControl
          label="Show"
          options={[
            { value: 'all', label: withCount('All', props.stats?.pending) },
            { value: 'risky', label: withCount('With a warning', props.riskCount) },
          ]}
          value={isRiskOnly ? 'risky' : 'all'}
          onChange={(value) => state.setIsRiskOnly(value === 'risky')}
        />
      }
    >
      <SplitList
        label={`Pending ${copy.noun}s`}
        backLabel={reportType === 'pc' ? 'PC approvals' : 'Handheld approvals'}
        entries={reports}
        query={props.queue.query}
        pagination={pagination}
        onPageChange={table.setPage}
        openEntry={openEntry}
        selection={selection}
        empty={
          table.debouncedSearch || isRiskOnly
            ? { title: 'No reports found', detail: 'Try another search, or show all reports.' }
            : { title: 'Nothing is waiting', detail: 'New reports appear here.' }
        }
        toolbar={
          <AdminToolbar
            search={{ value: table.search, onChange: table.setSearch, label: 'Search reports' }}
          >
            <FilterSelect label="Sort" options={sorts} {...sortSelect} />
          </AdminToolbar>
        }
        notice={
          <>
            {pendingGames > 0 && (
              <AdminNotice
                icon={Gamepad2}
                title={`${formatCountLabel('game', pendingGames)} ${pendingGames === 1 ? 'waits' : 'wait'} for review`}
                className="mb-4.5"
                action={
                  <Button asChild variant="secondary" size="sm">
                    <Link href={ADMIN_ROUTES.GAME_APPROVALS}>View games</Link>
                  </Button>
                }
              >
                Approve the game before its reports.
              </AdminNotice>
            )}
            {state.canAutoReject && isRiskOnly && (
              <ReviewRiskAutoRejectPanel
                reportLabel={RISK_SCOPES[reportType]}
                eligibleCount={props.autoRejectPreview.eligibleCount}
                reviewRiskQueueCount={props.autoRejectPreview.reviewRiskQueueCount}
                isCountLoading={props.autoRejectPreview.isPending}
                hasCountError={props.autoRejectPreview.isError}
                isSubmitting={props.isAutoRejecting}
                onAutoReject={() => void autoRejectRiskyReports()}
              />
            )}
          </>
        }
        renderRow={(report) => ({
          title: report.game.title,
          detail: [
            ...props.getHardware(report).map((part) => part.value),
            report.author?.name ?? 'Deleted user',
          ].join(', '),
          leading: <GameCover game={report.game} className="max-sm:hidden" />,
          trailing: (
            <>
              <RiskIcon report={report} />
              {report.performance && (
                <PerformanceBadge
                  rank={report.performance.rank}
                  label={report.performance.label}
                  description={report.performance.description}
                />
              )}
            </>
          ),
        })}
        bulkBar={
          <BulkBar
            selectedIds={selection.ids}
            pageIds={(reports ?? []).map((report) => report.id)}
            onChange={selection.set}
            getUrl={(id) => reportHref(reportType, id)}
          >
            <Button size="sm" onClick={() => void bulkApprove()} isLoading={isBulkRunning}>
              Approve selected
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsRejecting(true)}
              disabled={isBulkRunning}
            >
              Reject selected
            </Button>
          </BulkBar>
        }
        detail={
          current && (
            <PendingReportCard
              key={current.id}
              report={current}
              hardware={props.getHardware(current)}
              reportHref={reportHref(reportType, current.id)}
              editHref={canEdit ? `/admin${reportHref(reportType, current.id)}/edit` : undefined}
              isDeciding={props.isDeciding}
              onApprove={() => approve(current)}
              onReject={() => setReview({ report: current, decision: ApprovalStatus.REJECTED })}
            >
              {props.renderContext?.(current)}
            </PendingReportCard>
          )
        }
      />

      {review && (
        <ReviewReportDialog
          reportType={reportType}
          report={review.report}
          decision={review.decision}
          isSubmitting={props.isDeciding}
          onClose={() => setReview(null)}
          onSubmit={(notes) => void submitReview(review, notes)}
        />
      )}
      {isRejecting && (
        <BulkRejectDialog
          count={selection.ids.length}
          noun={copy.noun}
          isSaving={isBulkRunning}
          onClose={() => setIsRejecting(false)}
          onReject={(notes) => void bulkReject(notes)}
        />
      )}
    </AdminPage>
  )
}
