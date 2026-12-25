'use client'

import { ExternalLink, Gamepad2, Pencil, Trash2, Undo2 } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import {
  type AdminReport,
  CREATED_COLUMN,
  EMULATOR_COLUMN,
  getGameColumn,
  RATING_COLUMN,
  STATUS_COLUMN,
  SYSTEM_COLUMN,
  USER_COLUMN,
} from '@/app/admin/components/report-columns'
import { getReportFacts, type ReportStats } from '@/app/admin/components/report-stats'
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
  Autocomplete,
  FilterSelect,
  LocalizedDate,
} from '@/components/ui'
import { REPORT_DELETION_REASON_LABELS } from '@/data/report-deletion-reasons'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import {
  useChosenEmulator,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { DeleteReportDialog } from '@/features/reports/delete/client/DeleteReportDialog'
import { useEraseReport } from '@/features/reports/delete/client/useEraseReport'
import { useReportDeletion } from '@/features/reports/delete/client/useReportDeletion'
import {
  canEraseDeletedReports,
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
} from '@/features/reports/delete/shared/report-delete.rules'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'
import {
  DELETED_FILTER,
  type ManagedStatusFilter,
  type ManageReportsState,
} from './useManageReportsState'

const STATUS_OPTIONS: { value: ManagedStatusFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]
const STATUS_OPTIONS_WITH_DELETED = [
  ...STATUS_OPTIONS,
  { value: DELETED_FILTER, label: 'Deleted' } as const,
]

export interface ManagedReport extends AdminReport {
  deletion: ReportDeletion | null
}

const DELETION_COLUMNS: AdminColumn<ManagedReport>[] = [
  {
    key: 'deletedAt',
    label: 'Deleted',
    width: 14,
    grow: 1.5,
    sortField: 'deletedAt',
    inRow: 'detail',
    render: ({ deletion }) =>
      deletion && (
        <>
          <span className="font-medium text-ink">
            {REPORT_DELETION_REASON_LABELS[deletion.reason]}
          </span>
          <span className="block text-sm text-soft">
            {`By ${deletion.deletedBy?.name ?? 'a former member'}, `}
            <LocalizedDate date={deletion.deletedAt} format="date" />
          </span>
          {deletion.note && (
            <span className="block text-sm whitespace-pre-line text-soft">
              {`Note: ${deletion.note}`}
            </span>
          )}
        </>
      ),
  },
  {
    key: 'erasedAt',
    label: 'Erased on',
    width: 8,
    render: ({ deletion }) => deletion && <LocalizedDate date={deletion.erasedAt} format="date" />,
  },
]

interface Props<TReport extends ManagedReport, THardware extends string> {
  reportType: ReportType
  state: ManageReportsState<THardware>
  storageKey: string
  hardwareColumns: readonly AdminColumn<TReport>[]
  hardwareFilters?: { node: ReactNode; isActive: boolean; clear: () => void }
  reports: TReport[] | undefined
  pagination: AdminPagination | undefined
  query: AdminListQuery
  stats: ReportStats | undefined
}

export function ManageReportsAdminPage<TReport extends ManagedReport, THardware extends string>(
  props: Props<TReport, THardware>,
) {
  const { reportType, state, hardwareColumns } = props
  const { table, filters, isShowingDeleted } = state
  const deletion = useReportDeletion(reportType)
  const eraseReport = useEraseReport(deletion.erase)
  const [reportToDelete, setReportToDelete] = useState<TReport | null>(null)
  const emulatorOptions = useEmulatorOptions()
  const chosenEmulator = useChosenEmulator(filters.emulatorId)
  const systemsQuery = api.systems.get.useQuery()
  const kind = REPORT_KINDS[reportType]
  const title = `${kind.label}s`
  const canEdit = hasPermission(state.permissions, PERMISSIONS.EDIT_ANY_LISTING)
  const canDelete = canManageDeletedReports(state.permissions)
  const canErase = canEraseDeletedReports(state.permissions)

  const editHref = (report: TReport) => `/admin${reportHref(reportType, report.id)}/edit`
  const viewHref = (report: TReport) => reportHref(reportType, report.id)
  const columns = useMemo<AdminColumn<TReport>[]>(
    () => [
      ...hardwareColumns,
      ...(isShowingDeleted ? DELETION_COLUMNS : []),
      { ...EMULATOR_COLUMN, isOptional: isShowingDeleted },
      ...(isShowingDeleted ? [] : [RATING_COLUMN, STATUS_COLUMN, CREATED_COLUMN]),
      SYSTEM_COLUMN,
      { ...USER_COLUMN, isOptional: true },
    ],
    [hardwareColumns, isShowingDeleted],
  )
  const isFiltered = Boolean(
    table.search ||
    filters.status ||
    filters.systemId ||
    filters.emulatorId ||
    props.hardwareFilters?.isActive,
  )

  return (
    <AdminPage title={title} facts={getReportFacts(props.stats)}>
      <AdminTableView
        // The deleted reports have columns of their own.
        key={isShowingDeleted ? 'deleted' : 'reports'}
        label={isShowingDeleted ? `Deleted ${title}` : title}
        table={table}
        titleColumn={getGameColumn<TReport>((report) =>
          canEdit && !report.deletion ? editHref(report) : viewHref(report),
        )}
        columns={columns}
        columnsStorageKey={isShowingDeleted ? undefined : props.storageKey}
        searchLabel="Search game, hardware, user or note"
        filters={
          <>
            <FilterSelect
              label="Status"
              options={canDelete ? STATUS_OPTIONS_WITH_DELETED : STATUS_OPTIONS}
              value={filters.status}
              onChange={state.setStatus}
            />
            <FilterSelect
              label="System"
              options={[
                { value: '', label: 'All' },
                ...(systemsQuery.data ?? []).map((system) => ({
                  value: system.id,
                  label: system.name,
                })),
              ]}
              value={filters.systemId}
              onChange={(value) => state.setFilter('systemId', value)}
            />
            <Autocomplete
              aria-label="Emulator"
              value={filters.emulatorId}
              onChange={(value) => state.setFilter('emulatorId', value ?? '')}
              options={emulatorOptions}
              selectedOption={chosenEmulator}
              placeholder="All emulators"
              searchPlaceholder="Search emulators..."
              className="w-full sm:w-56"
            />
            {props.hardwareFilters?.node}
          </>
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.setSearch('')
            state.clearFilters()
            props.hardwareFilters?.clear()
          },
        }}
        rows={props.reports}
        getKey={(report) => report.id}
        query={props.query}
        pagination={props.pagination}
        empty={
          isFiltered
            ? { title: 'No reports found', detail: 'Try another search or filter.' }
            : { title: 'No reports yet' }
        }
        getMenuLabel={(report) => `Actions for ${report.game.title}`}
        renderMenu={(report) => (
          <>
            {canEdit && !report.deletion && (
              <ActionMenuLink icon={Pencil} label="Edit" href={editHref(report)} />
            )}
            {canDelete && report.deletion && (
              <ActionMenuItem
                icon={Undo2}
                label="Restore"
                onSelect={() => void deletion.restore(report.id)}
                disabled={deletion.isRestoring}
              />
            )}
            <ActionMenuLink icon={ExternalLink} label="View report" href={viewHref(report)} />
            <ActionMenuLink icon={Gamepad2} label="View game" href={`/games/${report.game.id}`} />
            {canErase && report.deletion && (
              <ActionMenuItem
                icon={Trash2}
                label="Erase now"
                isDanger
                onSelect={() => void eraseReport(report.id)}
                disabled={deletion.isErasing}
              />
            )}
            {canDelete && !report.deletion && (
              <ActionMenuItem
                icon={Trash2}
                label="Delete"
                isDanger
                onSelect={() => setReportToDelete(report)}
              />
            )}
          </>
        )}
      />

      {reportToDelete && (
        <DeleteReportDialog
          report={reportToDelete}
          isAuthorNotified={isAuthorNotifiedOfDeletion(reportToDelete.author?.id, state.viewerId)}
          isDeleting={deletion.isDeleting}
          onClose={() => setReportToDelete(null)}
          onDelete={async (details) => {
            const isDeleted = await deletion.remove(
              { id: reportToDelete.id, ...details },
              { canUndo: true },
            )
            if (isDeleted) setReportToDelete(null)
          }}
        />
      )}
    </AdminPage>
  )
}
