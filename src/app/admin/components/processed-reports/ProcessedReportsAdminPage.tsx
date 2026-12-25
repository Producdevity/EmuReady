'use client'

import { CalendarClock, Check, ExternalLink, Pencil, User, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  type AdminReport,
  EMULATOR_COLUMN,
  getGameColumn,
  STATUS_COLUMN,
  SYSTEM_COLUMN,
  USER_COLUMN,
} from '@/app/admin/components/report-columns'
import { getReportFacts, type ReportStats } from '@/app/admin/components/report-stats'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import {
  type AdminColumn,
  type AdminListQuery,
  AdminPage,
  type AdminPagination,
  AdminTableView,
} from '@/components/admin'
import {
  ActionMenuItem,
  ActionMenuLink,
  FilterSelect,
  LocalizedDate,
  SegmentedControl,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { ApprovalStatus } from '@orm'
import { DecisionDialog } from './DecisionDialog'

export type ProcessedStatusFilter =
  typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED | ''

export interface ProcessedReport extends AdminReport {
  processedAt: Date | null
  processedNotes: string | null
  processedByUser: { id: string; name: string | null } | null
}

const STATUS_OPTIONS: { value: ProcessedStatusFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
]

const DECISION_COLUMNS: AdminColumn<ProcessedReport>[] = [
  {
    key: 'processedBy',
    label: 'By',
    width: 7,
    grow: 0.7,
    render: (report) =>
      report.processedByUser
        ? (report.processedByUser.name ?? 'Unnamed user')
        : report.processedAt && <span className="text-soft">Deleted user</span>,
  },
  {
    key: 'processedNotes',
    label: 'Note',
    width: 10,
    grow: 1.2,
    render: (report) =>
      report.processedNotes ? (
        <span className="line-clamp-2" title={report.processedNotes}>
          {report.processedNotes}
        </span>
      ) : (
        <span className="text-soft">None</span>
      ),
  },
  {
    key: 'processedAt',
    label: 'Date',
    width: 7,
    sortField: 'processedAt',
    render: (report) =>
      report.processedAt && <LocalizedDate date={report.processedAt} format="date" />,
  },
]

interface Props<TReport extends ProcessedReport, TSortField extends string> {
  reportType: ReportType
  table: UseAdminTableReturn<TSortField>
  status: ProcessedStatusFilter
  storageKey: string
  hardwareColumns: readonly AdminColumn<TReport>[]
  getHardwareName: (report: TReport) => string
  reports: TReport[] | undefined
  pagination: AdminPagination | undefined
  query: AdminListQuery
  stats: ReportStats | undefined
  changeStatus: (reportId: string, status: ApprovalStatus, notes?: string) => Promise<unknown>
  resetToPending: (reportId: string) => Promise<unknown>
  isSaving: boolean
  refresh: () => Promise<unknown>
}

export function ProcessedReportsAdminPage<
  TReport extends ProcessedReport,
  TSortField extends string,
>(props: Props<TReport, TSortField>) {
  const { reportType, table, hardwareColumns } = props
  const [decision, setDecision] = useState<{ report: TReport; status: ApprovalStatus } | null>(null)
  const viewer = api.users.me.useQuery().data
  const canEdit = hasPermission(viewer?.permissions, PERMISSIONS.EDIT_ANY_LISTING)
  const copy = REPORT_KINDS[reportType]
  const columns = useMemo<AdminColumn<TReport>[]>(
    () => [
      ...hardwareColumns.map((column) => ({ ...column, inRow: undefined, isOptional: true })),
      USER_COLUMN,
      STATUS_COLUMN,
      ...DECISION_COLUMNS,
      { ...EMULATOR_COLUMN, isOptional: true },
      SYSTEM_COLUMN,
    ],
    [hardwareColumns],
  )
  const isFiltered = Boolean(table.search || props.status)

  async function submitDecision(notes: string | undefined) {
    if (!decision) return
    const { report, status } = decision
    const succeeded = await runWithToast(async () => {
      if (status === ApprovalStatus.PENDING) {
        await props.resetToPending(report.id)
        return `${copy.label} returned to pending.`
      }
      await props.changeStatus(report.id, status, notes)
      return `${copy.label} ${status === ApprovalStatus.APPROVED ? 'approved' : 'rejected'}.`
    }, `Failed to change the ${copy.noun}`)
    await props.refresh()
    if (succeeded) setDecision(null)
  }

  return (
    <AdminPage
      title="Processed reports"
      facts={getReportFacts(props.stats)}
      actions={
        <SegmentedControl
          label="Type"
          options={REPORT_TYPES}
          value={reportType}
          onChange={(type) => table.setAdditionalParam('type', type)}
        />
      }
    >
      <AdminTableView
        label={`Processed ${copy.label}s`}
        table={table}
        titleColumn={getGameColumn<TReport>(
          (report) => reportHref(reportType, report.id),
          props.getHardwareName,
        )}
        columns={columns}
        columnsStorageKey={props.storageKey}
        searchLabel="Search game, hardware, user or note"
        filters={
          <FilterSelect
            label="Status"
            options={STATUS_OPTIONS}
            value={props.status}
            onChange={(status) => table.setAdditionalParam('status', status)}
          />
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.setSearch('')
            table.setAdditionalParam('status', '')
          },
        }}
        rows={props.reports}
        getKey={(report) => report.id}
        query={props.query}
        pagination={props.pagination}
        empty={
          isFiltered
            ? { title: 'No reports found', detail: 'Try another search or filter.' }
            : { title: 'No processed reports yet' }
        }
        getMenuLabel={(report) => `Actions for ${report.game.title}`}
        renderMenu={(report) => (
          <>
            {report.status === ApprovalStatus.REJECTED && (
              <ActionMenuItem
                icon={Check}
                label="Approve instead"
                onSelect={() => setDecision({ report, status: ApprovalStatus.APPROVED })}
              />
            )}
            {report.status === ApprovalStatus.APPROVED && (
              <ActionMenuItem
                icon={X}
                label="Reject instead"
                onSelect={() => setDecision({ report, status: ApprovalStatus.REJECTED })}
              />
            )}
            <ActionMenuItem
              icon={CalendarClock}
              label="Return to pending"
              onSelect={() => setDecision({ report, status: ApprovalStatus.PENDING })}
            />
            {canEdit && (
              <ActionMenuLink
                icon={Pencil}
                label="Edit"
                href={`/admin${reportHref(reportType, report.id)}/edit`}
              />
            )}
            <ActionMenuLink
              icon={ExternalLink}
              label="View report"
              href={reportHref(reportType, report.id)}
              target="_blank"
            />
            {report.author && (
              <ActionMenuLink
                icon={User}
                label="View user"
                href={`${ADMIN_ROUTES.USERS}/${report.author.id}`}
              />
            )}
          </>
        )}
      />
      {decision && (
        <DecisionDialog
          report={decision.report}
          newStatus={decision.status}
          isSaving={props.isSaving}
          onClose={() => setDecision(null)}
          onSubmit={(notes) => void submitDecision(notes)}
        />
      )}
    </AdminPage>
  )
}
