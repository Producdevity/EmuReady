'use client'

import { Clock } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'
import {
  type ReportHardwareColumn,
  type ReportPagination,
  type ReportStats,
} from '@/app/admin/components/report-table.types'
import { confirmBulkApproval } from '@/app/admin/utils'
import {
  AdminErrorState,
  AdminNotificationBanner,
  AdminPageLayout,
  AdminSearchFilters,
  AdminStatsDisplay,
  AdminTableContainer,
  AdminTableNoResults,
  ReviewRiskAutoRejectPanel,
  ReviewRiskFilterButton,
  ReviewRiskIndicator,
} from '@/components/admin'
import {
  CompatibilityReportReviewDecision,
  CompatibilityReportReviewModalAdapter,
  type CompatibilityReportReviewSource,
  useCompatibilityReportReviewDecisionModal,
} from '@/components/compatibility/review'
import { EmulatorIcon, SystemIcon } from '@/components/icons'
import {
  ApproveButton,
  BulkActions,
  Checkbox,
  ColumnVisibilityControl,
  DisplayToggleButton,
  ImageRenderer,
  LoadingSpinner,
  LocalizedDate,
  Pagination,
  RejectButton,
  SortableHeader,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useConfirmDialog,
  ViewButton,
  ViewUserButton,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import {
  type ColumnDefinition,
  useColumnVisibility,
  useEmulatorLogos,
  useLocalStorage,
} from '@/hooks'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import getErrorMessage from '@/utils/getErrorMessage'
import getImageUrl from '@/utils/getImageUrl'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { type PendingReportsState } from './usePendingReportsState'

type PendingReport = CompatibilityReportReviewSource & { id: string }

interface ServerMessage {
  message: string
}

const KIND_COPY: Record<ReportType, { label: string; noun: string; scope: 'handheld' | 'PC' }> = {
  handheld: { label: 'Handheld Report', noun: 'handheld report', scope: 'handheld' },
  pc: { label: 'PC Report', noun: 'PC report', scope: 'PC' },
}

interface Props<TReport extends PendingReport, THardwareSortField extends string> {
  reportType: ReportType
  state: PendingReportsState<THardwareSortField>
  storageKey: string
  hardwareColumns: ReportHardwareColumn<TReport, THardwareSortField>[]
  reportHref: (reportId: string) => string
  queue: {
    reports: TReport[]
    pagination?: ReportPagination
    isPending: boolean
    errorMessage: string | null
    onRetry: () => void
  }
  stats: { data?: ReportStats; isPending: boolean }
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

function buildColumns<TReport>(
  hardwareColumns: ReportHardwareColumn<TReport, string>[],
): ColumnDefinition[] {
  return [
    { key: 'thumbnail', label: 'Thumbnail', defaultVisible: true },
    { key: 'game', label: 'Game', defaultVisible: true },
    { key: 'system', label: 'System', defaultVisible: true },
    { key: 'author', label: 'Author', defaultVisible: true },
    ...hardwareColumns.map((column) => ({
      key: column.key,
      label: column.label,
      defaultVisible: column.defaultVisible,
    })),
    { key: 'emulator', label: 'Emulator', defaultVisible: true },
    { key: 'submittedAt', label: 'Submitted', defaultVisible: false },
    { key: 'actions', label: 'Actions', alwaysVisible: true },
  ]
}

interface SubmittedAtProps {
  date: Date
}

function SubmittedAt(props: SubmittedAtProps) {
  return (
    <Tooltip>
      <TooltipTrigger>
        <span className="cursor-help">
          <LocalizedDate date={props.date} format="timeAgo" />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <LocalizedDate date={props.date} format="dateTime" />
      </TooltipContent>
    </Tooltip>
  )
}

function formatOptionalCountLabel(word: string, count: number | undefined): string {
  return count === undefined ? 'Loading...' : formatCountLabel(word, count)
}

export function PendingReportsAdminPage<
  TReport extends PendingReport,
  THardwareSortField extends string,
>(props: Props<TReport, THardwareSortField>) {
  const router = useRouter()
  const copy = KIND_COPY[props.reportType]
  const table = props.state.table
  const columns = useMemo(() => buildColumns(props.hardwareColumns), [props.hardwareColumns])
  const columnVisibility = useColumnVisibility(columns, { storageKey: props.storageKey })
  const [showSystemIcons, setShowSystemIcons, isSystemIconsHydrated] = useLocalStorage(
    storageKeys.showSystemIcons,
    true,
    BooleanPreferenceSchema,
  )
  const emulatorLogos = useEmulatorLogos()
  const gameStatsQuery = api.games.stats.useQuery()
  const approvalModal = useCompatibilityReportReviewDecisionModal<TReport>()
  const confirm = useConfirmDialog()

  const permissions = props.state.currentUser?.permissions
  const canApprove = hasPermission(permissions, PERMISSIONS.APPROVE_LISTINGS)
  const canViewUsers = hasPermission(permissions, PERMISSIONS.MANAGE_USERS)
  const reports = props.queue.reports
  const selectedIds = props.state.selectedIds
  const isRiskOnly = props.state.reviewRiskFilter.isRiskOnly

  async function run(action: () => Promise<ServerMessage | string>, failure: string) {
    try {
      const result = await action()
      toast.success(typeof result === 'string' ? result : result.message)
      return true
    } catch (error) {
      logger.error(`${failure}:`, error)
      toast.error(`${failure}: ${getErrorMessage(error)}`)
      return false
    } finally {
      await props.refresh()
    }
  }

  async function submitDecision() {
    const report = approvalModal.selectedReport
    if (!report || !approvalModal.decision) return
    const isApproval = approvalModal.decision === CompatibilityReportReviewDecision.APPROVED
    const succeeded = isApproval
      ? await run(async () => {
          const result = await props.approve(report.id)
          return result.status === ApprovalStatus.REJECTED
            ? `${copy.label} rejected automatically because its author is banned.`
            : `${copy.label} approved.`
        }, `Failed to approve ${copy.noun}`)
      : await run(async () => {
          await props.reject(report.id, approvalModal.notes || undefined)
          return `${copy.label} rejected.`
        }, `Failed to reject ${copy.noun}`)
    if (succeeded) approvalModal.close()
  }

  async function bulkApprove(reportIds: string[]) {
    const confirmed = await confirmBulkApproval(reports, reportIds, confirm, `${copy.noun}s`)
    if (!confirmed) return
    const succeeded = await run(
      () => props.bulkApprove(reportIds),
      `Failed to approve the selected ${copy.noun}s`,
    )
    if (succeeded) props.state.setSelectedIds([])
  }

  async function bulkReject(reportIds: string[], notes?: string) {
    const succeeded = await run(
      () => props.bulkReject(reportIds, notes),
      `Failed to reject the selected ${copy.noun}s`,
    )
    if (succeeded) props.state.setSelectedIds([])
  }

  async function autoRejectRiskyReports() {
    if (props.autoRejectPreview.isError) {
      toast.error('Failed to load the auto-reject count. Please refresh and try again.')
      return
    }
    const eligibleCount = props.autoRejectPreview.eligibleCount ?? 0
    if (eligibleCount === 0) {
      toast.warning(`No ${copy.noun}s currently match the auto-reject rule.`)
      return
    }

    const eligibleLabel = formatCountLabel(copy.noun, eligibleCount)
    const confirmed = await confirm({
      title: `Reject ${eligibleLabel}?`,
      description: `This scans all pending ${copy.noun}s and rejects ${eligibleLabel} with high author risk, or with high submission risk and at least one author risk signal. Rejection notes will be generated automatically.`,
      details: [
        { label: 'Will reject', value: eligibleLabel, tone: 'danger' },
        { label: 'Scope', value: `All pending ${copy.noun}s` },
        {
          label: 'All pending review-risk queue',
          value: formatOptionalCountLabel(copy.noun, props.autoRejectPreview.reviewRiskQueueCount),
        },
        { label: 'Rule', value: 'High author risk, or high submission risk + author risk signal' },
      ],
      confirmText: `Reject ${eligibleCount.toLocaleString()} Report${eligibleCount === 1 ? '' : 's'}`,
      cancelText: 'Cancel',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    const succeeded = await run(props.autoReject, `Failed to auto-reject review-risk ${copy.noun}s`)
    if (succeeded) props.state.setSelectedIds([])
  }

  function selectAll(selected: boolean) {
    props.state.setSelectedIds(selected ? reports.map((report) => report.id) : [])
  }

  function selectReport(reportId: string, selected: boolean) {
    props.state.setSelectedIds((previous) =>
      selected ? [...previous, reportId] : previous.filter((id) => id !== reportId),
    )
  }

  if (props.queue.errorMessage) {
    return <AdminErrorState message={props.queue.errorMessage} onRetry={props.queue.onRetry} />
  }

  const pendingGames = gameStatsQuery.data?.pending ?? 0

  return (
    <AdminPageLayout
      title={`${copy.label} Approvals`}
      description={`Review and approve or reject pending ${copy.noun} submissions`}
      headerActions={
        <>
          <DisplayToggleButton
            showLogos={showSystemIcons}
            onToggle={() => setShowSystemIcons(!showSystemIcons)}
            isHydrated={isSystemIconsHydrated}
            logoLabel="Show System Icons"
            nameLabel="Show System Names"
          />
          <DisplayToggleButton
            showLogos={emulatorLogos.showEmulatorLogos}
            onToggle={emulatorLogos.toggleEmulatorLogos}
            isHydrated={emulatorLogos.isHydrated}
            logoLabel="Show Emulator Logos"
            nameLabel="Show Emulator Names"
          />
          <ColumnVisibilityControl columns={columns} columnVisibility={columnVisibility} />
        </>
      }
    >
      <AdminStatsDisplay
        stats={[
          { label: 'Total', value: props.stats.data?.total, color: 'blue' },
          { label: 'Pending', value: props.stats.data?.pending, color: 'yellow' },
          { label: 'Approved', value: props.stats.data?.approved, color: 'green' },
          { label: 'Rejected', value: props.stats.data?.rejected, color: 'red' },
        ]}
        isLoading={props.stats.isPending}
      />

      {pendingGames > 0 && (
        <AdminNotificationBanner
          type="warning"
          title="Pending Games Awaiting Approval"
          message={`There ${pendingGames === 1 ? 'is' : 'are'} ${formatCountLabel('game', pendingGames)} waiting for admin approval.`}
          actionLabel="Review Games"
          actionUrl="/admin/games/approvals"
        />
      )}

      <AdminSearchFilters table={table} searchPlaceholder={`Search ${copy.noun}s...`}>
        <ReviewRiskFilterButton
          isActive={isRiskOnly}
          onToggle={props.state.reviewRiskFilter.toggleRiskFilter}
        />
      </AdminSearchFilters>

      {props.state.canAutoReject && isRiskOnly && (
        <ReviewRiskAutoRejectPanel
          reportLabel={copy.scope}
          eligibleCount={props.autoRejectPreview.eligibleCount}
          reviewRiskQueueCount={props.autoRejectPreview.reviewRiskQueueCount}
          isCountLoading={props.autoRejectPreview.isPending}
          hasCountError={props.autoRejectPreview.isError}
          isSubmitting={props.isAutoRejecting}
          onAutoReject={() => {
            void autoRejectRiskyReports()
          }}
        />
      )}

      {reports.length > 0 && (
        <BulkActions
          selectedIds={selectedIds}
          totalCount={reports.length}
          onSelectAll={selectAll}
          onClearSelection={() => props.state.setSelectedIds([])}
          actions={{
            openInTabs: { label: 'Open in Tabs', getUrl: props.reportHref },
            approve: { label: 'Approve Selected', onAction: bulkApprove },
            reject: { label: 'Reject Selected', onAction: bulkReject },
          }}
        />
      )}

      <AdminTableContainer>
        {props.queue.isPending ? (
          <LoadingSpinner text={`Loading pending ${copy.noun}s...`} />
        ) : reports.length === 0 ? (
          <AdminTableNoResults icon={Clock} hasQuery={!!table.search || isRiskOnly} />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <Checkbox
                      aria-label="Select all reports"
                      checked={selectedIds.length === reports.length}
                      onChange={(event) => selectAll(event.target.checked)}
                    />
                  </th>
                  {columnVisibility.isColumnVisible('thumbnail') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Thumbnail
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('game') && (
                    <SortableHeader
                      label="Game"
                      field="game.title"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('system') && (
                    <SortableHeader
                      label="System"
                      field="game.system.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('author') && (
                    <SortableHeader
                      label="Author"
                      field="author.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {props.hardwareColumns.map(
                    (column) =>
                      columnVisibility.isColumnVisible(column.key) && (
                        <SortableHeader
                          key={column.key}
                          label={column.label}
                          field={column.sortField}
                          currentSortField={table.sortField}
                          currentSortDirection={table.sortDirection}
                          onSort={table.handleSort}
                          className="px-6 py-3 text-left"
                        />
                      ),
                  )}
                  {columnVisibility.isColumnVisible('emulator') && (
                    <SortableHeader
                      label="Emulator"
                      field="emulator.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('submittedAt') && (
                    <SortableHeader
                      label="Submitted"
                      field="createdAt"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4">
                      <Checkbox
                        aria-label={`Select ${report.game.title}`}
                        checked={selectedIds.includes(report.id)}
                        onChange={(event) => selectReport(report.id, event.target.checked)}
                      />
                    </td>
                    {columnVisibility.isColumnVisible('thumbnail') && (
                      <td className="px-6 py-4">
                        {report.game.imageUrl ? (
                          <ImageRenderer
                            src={getImageUrl(report.game.imageUrl, report.game.title)}
                            alt={report.game.title}
                            width={40}
                            height={40}
                            className="object-cover rounded"
                            unoptimized
                          />
                        ) : (
                          <span className="sr-only">No image</span>
                        )}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('game') && (
                      <td className="px-6 py-4">
                        <Link
                          href={props.reportHref(report.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {report.game.title}
                        </Link>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('system') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        {isSystemIconsHydrated && showSystemIcons && report.game.system.key ? (
                          <SystemIcon
                            name={report.game.system.name}
                            systemKey={report.game.system.key}
                            size="md"
                          />
                        ) : (
                          report.game.system.name
                        )}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('author') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        <div className="flex items-center gap-2">
                          {report.author ? (
                            <Link
                              href={`/admin/users?userId=${report.author.id}`}
                              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                              title="View user details"
                            >
                              {report.author.name ?? 'Unknown'}
                            </Link>
                          ) : (
                            'Anonymous'
                          )}
                          <ReviewRiskIndicator
                            authorRiskProfile={report.authorRiskProfile}
                            submissionRiskProfile={report.submissionRiskProfile}
                            size="sm"
                            onInvestigate={(authorId) =>
                              router.push(`/admin/users?userId=${authorId}&tab=reports`)
                            }
                          />
                        </div>
                      </td>
                    )}
                    {props.hardwareColumns.map(
                      (column) =>
                        columnVisibility.isColumnVisible(column.key) && (
                          <td
                            key={column.key}
                            className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100"
                          >
                            {column.render(report)}
                          </td>
                        ),
                    )}
                    {columnVisibility.isColumnVisible('emulator') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        <EmulatorIcon
                          name={report.emulator.name}
                          logo={report.emulator.logo}
                          showLogo={emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos}
                          size="sm"
                        />
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('submittedAt') && (
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                        <SubmittedAt date={report.createdAt} />
                      </td>
                    )}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {canApprove && (
                          <ApproveButton
                            title={`Approve ${copy.label}`}
                            onClick={() =>
                              approvalModal.open(report, CompatibilityReportReviewDecision.APPROVED)
                            }
                            disabled={props.isDeciding}
                          />
                        )}
                        {canApprove && (
                          <RejectButton
                            title={`Reject ${copy.label}`}
                            onClick={() =>
                              approvalModal.open(report, CompatibilityReportReviewDecision.REJECTED)
                            }
                            disabled={props.isDeciding}
                          />
                        )}
                        {report.author && canViewUsers && (
                          <ViewUserButton
                            title="View User Details"
                            href={`/admin/users?userId=${report.author.id}`}
                          />
                        )}
                        <ViewButton
                          title={`View ${copy.label}`}
                          href={props.reportHref(report.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminTableContainer>

      {props.queue.pagination && props.queue.pagination.pages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
          <Pagination
            page={table.page}
            totalPages={props.queue.pagination.pages}
            totalItems={props.queue.pagination.total}
            itemsPerPage={props.queue.pagination.limit}
            onPageChange={table.setPage}
          />
        </div>
      )}

      {approvalModal.isOpen && approvalModal.selectedReport && approvalModal.decision && (
        <CompatibilityReportReviewModalAdapter
          isOpen={approvalModal.isOpen}
          onClose={approvalModal.close}
          decision={approvalModal.decision}
          reportLabel={copy.label}
          report={approvalModal.selectedReport}
          rejectionNotes={approvalModal.notes}
          onRejectionNotesChange={approvalModal.setNotes}
          onSubmit={submitDecision}
          isSubmitting={props.isDeciding}
        />
      )}
    </AdminPageLayout>
  )
}
