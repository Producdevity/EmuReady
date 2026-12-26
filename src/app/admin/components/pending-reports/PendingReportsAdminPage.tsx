'use client'

import { Gamepad2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { BulkRejectDialog } from '@/app/admin/components/BulkRejectDialog'
import { GameCover } from '@/app/admin/components/GameCover'
import {
  type DecisionQueue,
  FailedDecisions,
  isApproval,
  type QueueEntry,
  type ReviewDecision,
  ShortcutsLine,
  usePendingCount,
  useReviewQueue,
} from '@/app/admin/components/queue'
import { type ReportStats } from '@/app/admin/components/report-stats'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { confirmBulkApproval } from '@/app/admin/utils'
import { getAuthorName } from '@/app/admin/utils/user-name'
import {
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
  REJECTION_REASONS,
  type ReviewSource,
} from '@/components/compatibility/review'
import {
  Button,
  FilterSelect,
  RatingMark,
  SegmentedControl,
  Skeleton,
  useConfirmDialog,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { useSortSelect } from '@/hooks/admin'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { isAuthorBanned } from './is-author-banned'
import { PendingReportCard } from './PendingReportCard'
import { RiskIcon } from './RiskIcon'
import { type PendingReportsState } from './usePendingReportsState'

type PendingReport = ReviewSource & QueueEntry

const getTitle = (report: PendingReport) => report.game.title

const RISK_SCOPES: Record<ReportType, 'handheld' | 'PC'> = { handheld: 'handheld', pc: 'PC' }

interface Props<TReport extends PendingReport, THardwareSortField extends string> {
  reportType: ReportType
  state: PendingReportsState<THardwareSortField>
  hardwareSorts: readonly { field: THardwareSortField; label: string }[]
  getHardware: (report: TReport) => { label: string; value: string }[]
  /** Facts of other reports that help with the decision. */
  renderContext?: (report: TReport) => ReactNode
  decisions: DecisionQueue<TReport>
  queue: {
    reports: TReport[] | undefined
    pagination?: AdminPagination
    query: AdminListQuery & { dataUpdatedAt: number }
  }
  stats: { data: ReportStats | undefined; dataUpdatedAt: number }
  risky: { count: number | undefined; dataUpdatedAt: number }
  autoRejectPreview: {
    eligibleCount?: number
    reviewRiskQueueCount?: number
    isPending: boolean
    isError: boolean
  }
  approve: (reportId: string) => Promise<unknown>
  reject: (reportId: string, notes: string | undefined) => Promise<unknown>
  bulkApprove: (reportIds: string[]) => Promise<BulkResult>
  bulkReject: (reportIds: string[], notes: string | undefined) => Promise<BulkResult>
  getStatus: (reportId: string) => Promise<ApprovalStatus>
  autoReject: () => Promise<{ message: string }>
  isAutoRejecting: boolean
  refresh: () => Promise<unknown>
}

interface BulkResult {
  rejectedCount: number
  skippedCount: number
}

function getBulkWarning(result: BulkResult, decision: ReviewDecision) {
  const sentences = [
    isApproval(decision) &&
      result.rejectedCount > 0 &&
      `${formatCountLabel('report', result.rejectedCount)} of banned users rejected automatically.`,
    result.skippedCount > 0 &&
      `${formatCountLabel('report', result.skippedCount)} already decided before.`,
  ].filter(Boolean)
  return sentences.length > 0 ? sentences.join(' ') : undefined
}

const hasWarning = (report: PendingReport) =>
  getHighestReviewRiskSeverity(getReviewRiskGroups(report)) !== null

function withCount(label: string, count: number | undefined) {
  return `${label} ${count?.toLocaleString('en') ?? '...'}`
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
  const showsStatistics = canViewStatistics || !state.currentUser
  const isCountingGames = !state.currentUser || gameStatsQuery.isLoading
  const pendingGames = gameStatsQuery.data?.pending ?? 0
  const sortSelect = useSortSelect(table, state.sortFields)
  const router = useRouter()
  const [isRejecting, setIsRejecting] = useState(false)
  const confirm = useConfirmDialog()

  const getEditHref = (report: TReport) => `/admin${reportHref(reportType, report.id)}/edit`

  async function send(selected: readonly TReport[], decision: ReviewDecision) {
    const [report, ...others] = selected
    if (!report) return undefined
    if (others.length > 0) {
      const ids = selected.map((entry) => entry.id)
      const result = isApproval(decision)
        ? await props.bulkApprove(ids)
        : await props.bulkReject(ids, decision.notes)
      return getBulkWarning(result, decision)
    }
    if (isApproval(decision)) await props.approve(report.id)
    else await props.reject(report.id, decision.notes)
    return undefined
  }

  const queue = useReviewQueue({
    queue: props.decisions,
    entries: reports,
    pagination,
    dataUpdatedAt: props.queue.query.dataUpdatedAt,
    onPageChange: table.setPage,
    noun: 'report',
    getStatus: (report) =>
      props.getStatus(report.id).catch((error: unknown) => {
        if (isTRPCNotFoundError(error)) return null
        throw error
      }),
    getTitle,
    getOtherResult: (report, decision) =>
      isApproval(decision) && isAuthorBanned(report)
        ? 'rejected, because its author is banned'
        : undefined,
    send,
    refresh: props.refresh,
    reasons: REJECTION_REASONS,
    selection,
    onEdit: canEdit ? (report) => router.push(getEditHref(report)) : undefined,
  })
  const { openEntry } = queue

  const pending = usePendingCount(props.decisions, {
    count: props.stats.data?.pending,
    dataUpdatedAt: props.stats.dataUpdatedAt,
  })
  const pendingRisky = usePendingCount(props.decisions, props.risky, hasWarning)

  async function approveSelected() {
    const selected = reports?.filter((report) => selection.ids.includes(report.id)) ?? []
    if (await confirmBulkApproval(selected, confirm, copy.noun)) {
      queue.decideSelected({ status: ApprovalStatus.APPROVED })
    }
  }

  function rejectSelected(notes: string | undefined) {
    setIsRejecting(false)
    queue.decideSelected({ status: ApprovalStatus.REJECTED, ...(notes && { notes }) })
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
    })
    if (!confirmed) return
    const succeeded = await runWithToast(
      async () => (await props.autoReject()).message,
      `Failed to reject ${copy.noun}s with a warning`,
    )
    await props.refresh()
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
      subtitle={
        isCountingGames ? (
          <div className="py-1">
            <Skeleton className="h-10 w-157 max-w-full sm:h-4" />
          </div>
        ) : (
          pendingGames > 0 && (
            <span className="flex items-start gap-2.5">
              <Gamepad2 aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
              <span>
                {`${formatCountLabel('game', pendingGames)} ${pendingGames === 1 ? 'is' : 'are'} waiting for review. Approve a game before its reports. `}
                <Link href={ADMIN_ROUTES.GAME_APPROVALS} className="text-accent hover:underline">
                  View games
                </Link>
              </span>
            </span>
          )
        )
      }
      facts={
        showsStatistics
          ? [
              { value: pending, label: 'pending' },
              { value: props.stats.data?.approved, label: 'approved' },
              { value: props.stats.data?.rejected, label: 'rejected' },
            ]
          : undefined
      }
      actions={
        <SegmentedControl
          label="Show"
          options={[
            { value: 'all', label: showsStatistics ? withCount('All', pending) : 'All' },
            { value: 'risky', label: withCount('With a warning', pendingRisky) },
          ]}
          value={isRiskOnly ? 'risky' : 'all'}
          onChange={(value) => state.setIsRiskOnly(value === 'risky')}
        />
      }
    >
      <SplitList
        label={`Pending ${copy.noun}s`}
        backLabel="List"
        entries={queue.rows}
        leavingIds={queue.leavingIds}
        steps={queue.steps}
        query={props.queue.query}
        pagination={pagination}
        onPageChange={table.setPage}
        openEntry={openEntry}
        selection={selection}
        empty={
          queue.nextPage ??
          (table.debouncedSearch || isRiskOnly
            ? { title: 'No reports found', detail: 'Try another search, or show all reports.' }
            : { title: 'Nothing is waiting', detail: 'New reports appear here.' })
        }
        toolbar={
          <>
            <FailedDecisions {...queue.failures} noun="report" getTitle={getTitle} />
            <AdminToolbar
              search={{ value: table.search, onChange: table.setSearch, label: 'Search reports' }}
            >
              <FilterSelect label="Sort" options={sorts} {...sortSelect} />
            </AdminToolbar>
          </>
        }
        notice={
          <>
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
            getAuthorName(report.author),
          ].join(', '),
          leading: <GameCover game={report.game} className="max-sm:hidden" />,
          trailing: (
            <>
              <RiskIcon report={report} />
              {report.performance && <RatingMark performance={report.performance} />}
            </>
          ),
          problem: queue.getProblem(report.id),
        })}
        bulkBar={
          <>
            <ShortcutsLine isOn={queue.shortcuts.isOn} onToggle={queue.shortcuts.toggle} />
            <BulkBar
              selectedIds={selection.ids}
              pageIds={(reports ?? []).map((report) => report.id)}
              onChange={selection.set}
              getUrl={(id) => reportHref(reportType, id)}
            >
              <Button size="sm" onClick={() => void approveSelected()}>
                Approve selected
              </Button>
              <Button variant="danger" size="sm" onClick={() => setIsRejecting(true)}>
                Reject selected
              </Button>
            </BulkBar>
          </>
        }
        detail={
          current && (
            <>
              {!queue.isCurrentFailed && (
                <FailedDecisions
                  {...queue.failures}
                  noun="report"
                  getTitle={getTitle}
                  className="desk:hidden"
                />
              )}
              <PendingReportCard
                key={current.id}
                report={current}
                hardware={props.getHardware(current)}
                reportHref={reportHref(reportType, current.id)}
                editHref={canEdit ? getEditHref(current) : undefined}
                bar={queue.bar}
              >
                {props.renderContext?.(current)}
              </PendingReportCard>
            </>
          )
        }
      />

      {isRejecting && (
        <BulkRejectDialog
          count={selection.ids.length}
          noun={copy.noun}
          onClose={() => setIsRejecting(false)}
          onReject={rejectSelected}
        />
      )}
    </AdminPage>
  )
}
