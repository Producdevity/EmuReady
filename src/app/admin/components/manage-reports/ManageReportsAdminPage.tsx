'use client'

import Link from 'next/link'
import { type ReactNode, useMemo, useState } from 'react'
import {
  type ReportHardwareColumn,
  type ReportPagination,
  type ReportStats,
} from '@/app/admin/components/report-table.types'
import {
  AdminErrorState,
  AdminPageLayout,
  AdminSearchFilters,
  AdminStatsDisplay,
  AdminTableContainer,
  AdminTableNoResults,
} from '@/components/admin'
import { EmulatorIcon, SystemIcon } from '@/components/icons'
import {
  ApprovalStatusBadge,
  Autocomplete,
  ColumnVisibilityControl,
  DeleteButton,
  DisplayToggleButton,
  EditButton,
  ImageRenderer,
  LoadingSpinner,
  LocalizedDate,
  Pagination,
  Select,
  type SelectChoice,
  SortableHeader,
  UndoButton,
  ViewButton,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import {
  useChosenEmulator,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { DeleteReportDialog } from '@/features/reports/delete/client/DeleteReportDialog'
import { DeletionSummary } from '@/features/reports/delete/client/DeletionSummary'
import { useEraseReport } from '@/features/reports/delete/client/useEraseReport'
import { useReportDeletion } from '@/features/reports/delete/client/useReportDeletion'
import {
  canEraseDeletedReports,
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
} from '@/features/reports/delete/shared/report-delete.rules'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import {
  type ColumnDefinition,
  useColumnVisibility,
  useEmulatorLogos,
  useLocalStorage,
} from '@/hooks'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, type Game } from '@orm'
import {
  DELETED_FILTER,
  type ManagedReportSortField,
  type ManagedStatusFilter,
  type ManageReportsState,
} from './useManageReportsState'

const STATUS_OPTIONS: SelectChoice<ManagedStatusFilter>[] = [
  { value: '', label: 'All Statuses' },
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

const STATUS_OPTIONS_WITH_DELETED: SelectChoice<ManagedStatusFilter>[] = [
  ...STATUS_OPTIONS,
  { value: DELETED_FILTER, label: 'Deleted' },
]

const KIND_COPY: Record<ReportType, { title: string; noun: string }> = {
  handheld: { title: 'Manage Handheld Reports', noun: 'handheld reports' },
  pc: { title: 'Manage PC Reports', noun: 'PC reports' },
}

const HEADER_CLASS = 'px-6 py-3 text-left'
const CELL_CLASS = 'px-6 py-4 text-sm text-gray-900 dark:text-gray-100'

interface ManagedReport {
  id: string
  status: ApprovalStatus
  createdAt: Date
  game: Pick<Game, 'id' | 'title' | 'boxartUrl' | 'bannerUrl' | 'imageUrl'> & {
    system: { name: string; key: string | null }
  }
  emulator: { name: string; logo: string | null }
  performance: { label: string; rank: number }
  author: { id: string; name: string | null } | null
  deletion: ReportDeletion | null
}

interface Props<TReport extends ManagedReport, THardware extends string> {
  reportType: ReportType
  state: ManageReportsState<THardware>
  storageKey: string
  hardwareColumns: ReportHardwareColumn<TReport, THardware>[]
  hardwareFilters?: { node: ReactNode; isActive: boolean; clear: () => void }
  reportHref: (id: string) => string
  editHref: (id: string) => string
  query: {
    reports: TReport[]
    pagination: ReportPagination | undefined
    isPending: boolean
    errorMessage: string | undefined
    onRetry: () => void
  }
  stats: { data: ReportStats | null | undefined; isPending: boolean }
}

function buildColumns<TReport, THardware extends string>(
  hardwareColumns: ReportHardwareColumn<TReport, THardware>[],
): ColumnDefinition[] {
  return [
    { key: 'game', label: 'Game', defaultVisible: true },
    { key: 'system', label: 'System', defaultVisible: true },
    ...hardwareColumns.map((column) => ({
      key: column.key,
      label: column.label,
      defaultVisible: column.defaultVisible ?? true,
    })),
    { key: 'emulator', label: 'Emulator', defaultVisible: true },
    { key: 'performance', label: 'Performance', defaultVisible: true },
    { key: 'author', label: 'Author', defaultVisible: false },
    { key: 'status', label: 'Status', defaultVisible: true },
    { key: 'createdAt', label: 'Created', defaultVisible: false },
    { key: 'actions', label: 'Actions', alwaysVisible: true },
  ]
}

export function ManageReportsAdminPage<TReport extends ManagedReport, THardware extends string>(
  props: Props<TReport, THardware>,
) {
  const deletion = useReportDeletion(props.reportType)
  const eraseReport = useEraseReport(deletion.erase)
  const [reportToDelete, setReportToDelete] = useState<TReport | null>(null)
  const copy = KIND_COPY[props.reportType]
  const table = props.state.table
  const filters = props.state.filters
  const columns = useMemo(() => buildColumns(props.hardwareColumns), [props.hardwareColumns])
  const columnVisibility = useColumnVisibility(columns, { storageKey: props.storageKey })
  const [showSystemIcons, setShowSystemIcons, isSystemIconsHydrated] = useLocalStorage(
    storageKeys.showSystemIcons,
    true,
    BooleanPreferenceSchema,
  )
  const emulatorLogos = useEmulatorLogos()
  const emulatorOptions = useEmulatorOptions()
  const chosenEmulator = useChosenEmulator(filters.emulatorId)
  const systemsQuery = api.systems.get.useQuery()

  const systemOptions: SelectChoice[] = [
    { value: '', label: 'All Systems' },
    ...(systemsQuery.data?.map((system) => ({ value: system.id, label: system.name })) ?? []),
  ]
  const canEdit = hasPermission(props.state.permissions, PERMISSIONS.EDIT_ANY_LISTING)
  const canDelete = canManageDeletedReports(props.state.permissions)
  const canErase = canEraseDeletedReports(props.state.permissions)
  const visibleColumnCount = Math.max(
    1,
    columns.filter((column) => columnVisibility.isColumnVisible(column.key)).length,
  )
  const hasFilters =
    Boolean(table.search) ||
    Boolean(filters.status) ||
    Boolean(filters.systemId) ||
    Boolean(filters.emulatorId) ||
    Boolean(props.hardwareFilters?.isActive)

  function header(label: string, field: ManagedReportSortField<THardware>) {
    return (
      <SortableHeader
        label={label}
        field={field}
        currentSortField={table.sortField}
        currentSortDirection={table.sortDirection}
        onSort={table.handleSort}
        className={HEADER_CLASS}
      />
    )
  }

  if (props.query.errorMessage) {
    return (
      <AdminErrorState
        title={`Unable to load ${copy.noun}`}
        message={props.query.errorMessage}
        onRetry={props.query.onRetry}
      />
    )
  }

  const pagination = props.query.pagination
  const isVisible = columnVisibility.isColumnVisible

  return (
    <AdminPageLayout
      title={copy.title}
      description={`Edit and manage all ${copy.noun} in the system`}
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
      {props.stats.data && (
        <AdminStatsDisplay
          stats={[
            { label: 'Total', value: props.stats.data.total ?? 0, color: 'blue' },
            { label: 'Approved', value: props.stats.data.approved ?? 0, color: 'green' },
            { label: 'Pending', value: props.stats.data.pending ?? 0, color: 'yellow' },
            { label: 'Rejected', value: props.stats.data.rejected ?? 0, color: 'red' },
          ]}
          isLoading={props.stats.isPending}
        />
      )}

      <AdminSearchFilters<ManagedReportSortField<THardware>>
        table={table}
        searchPlaceholder="Search reports, games, or authors..."
        onClear={() => {
          props.state.clearFilters()
          props.hardwareFilters?.clear()
        }}
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            label="Status"
            hideLabel
            options={canDelete ? STATUS_OPTIONS_WITH_DELETED : STATUS_OPTIONS}
            value={filters.status}
            onChange={props.state.setStatus}
            className="w-full sm:w-44"
          />
          <Select
            label="System"
            hideLabel
            options={systemOptions}
            value={filters.systemId}
            onChange={(value) => props.state.setFilter('systemId', value)}
            className="w-full sm:w-52"
          />
          <Autocomplete
            aria-label="Emulator"
            value={filters.emulatorId}
            onChange={(value) => props.state.setFilter('emulatorId', value ?? '')}
            options={emulatorOptions}
            selectedOption={chosenEmulator}
            placeholder="All emulators"
            searchPlaceholder="Search emulators..."
            className="w-full sm:w-64"
          />
          {props.hardwareFilters?.node}
        </div>
      </AdminSearchFilters>

      <AdminTableContainer>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                {isVisible('game') && header('Game', 'game.title')}
                {isVisible('system') && header('System', 'game.system.name')}
                {props.hardwareColumns.map(
                  (column) =>
                    isVisible(column.key) && (
                      <SortableHeader
                        key={column.key}
                        label={column.label}
                        field={column.sortField}
                        currentSortField={table.sortField}
                        currentSortDirection={table.sortDirection}
                        onSort={table.handleSort}
                        className={HEADER_CLASS}
                      />
                    ),
                )}
                {isVisible('emulator') && header('Emulator', 'emulator.name')}
                {isVisible('performance') && header('Performance', 'performance.rank')}
                {isVisible('author') && header('Author', 'author.name')}
                {isVisible('status') &&
                  (props.state.isShowingDeleted
                    ? header('Deleted', 'deletedAt')
                    : header('Status', 'status'))}
                {isVisible('createdAt') && header('Created', 'createdAt')}
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {props.query.isPending ? (
                <tr>
                  <td colSpan={visibleColumnCount} className="py-12">
                    <LoadingSpinner text="Loading Compatibility Reports..." />
                  </td>
                </tr>
              ) : props.query.reports.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumnCount}>
                    <AdminTableNoResults
                      hasQuery={hasFilters}
                      queryTitle={`No ${copy.noun} found matching your filters.`}
                      title={`No ${copy.noun} found.`}
                    />
                  </td>
                </tr>
              ) : (
                props.query.reports.map((report) => (
                  <tr key={report.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    {isVisible('game') && (
                      <td className="px-6 py-4">
                        <GameCell report={report} />
                      </td>
                    )}
                    {isVisible('system') && (
                      <td className={CELL_CLASS}>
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
                    {props.hardwareColumns.map(
                      (column) =>
                        isVisible(column.key) && (
                          <td key={column.key} className={CELL_CLASS}>
                            {column.render(report)}
                          </td>
                        ),
                    )}
                    {isVisible('emulator') && (
                      <td className={CELL_CLASS}>
                        <EmulatorIcon
                          name={report.emulator.name}
                          logo={report.emulator.logo}
                          showLogo={emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos}
                          size="sm"
                        />
                      </td>
                    )}
                    {isVisible('performance') && (
                      <td className={CELL_CLASS}>
                        <div className="font-medium">{report.performance.label}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          Rank: {report.performance.rank}
                        </div>
                      </td>
                    )}
                    {isVisible('author') && (
                      <td className={CELL_CLASS}>{report.author?.name ?? 'Unknown'}</td>
                    )}
                    {isVisible('status') && (
                      <td className={CELL_CLASS}>
                        {report.deletion ? (
                          <DeletionSummary deletion={report.deletion} />
                        ) : (
                          <ApprovalStatusBadge status={report.status} />
                        )}
                      </td>
                    )}
                    {isVisible('createdAt') && (
                      <td className={CELL_CLASS}>
                        <LocalizedDate date={report.createdAt} format="timeAgo" />
                      </td>
                    )}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canEdit && !report.deletion && (
                          <EditButton
                            href={props.editHref(report.id)}
                            title="Edit Compatibility Report"
                          />
                        )}
                        <ViewButton
                          href={props.reportHref(report.id)}
                          title="View Compatibility Report"
                        />
                        {canDelete && report.deletion && (
                          <UndoButton
                            title="Restore Compatibility Report"
                            onClick={() => void deletion.restore(report.id)}
                            disabled={deletion.isRestoring}
                          />
                        )}
                        {canErase && report.deletion && (
                          <DeleteButton
                            title="Erase Compatibility Report"
                            onClick={() => void eraseReport(report.id)}
                            disabled={deletion.isErasing}
                          />
                        )}
                        {canDelete && !report.deletion && (
                          <DeleteButton
                            title="Delete Compatibility Report"
                            onClick={() => setReportToDelete(report)}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination && pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
            <Pagination
              page={table.page}
              totalPages={pagination.pages}
              onPageChange={table.setPage}
            />
          </div>
        )}
      </AdminTableContainer>

      {reportToDelete && (
        <DeleteReportDialog
          report={reportToDelete}
          isAuthorNotified={isAuthorNotifiedOfDeletion(
            reportToDelete.author?.id,
            props.state.viewerId,
          )}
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
    </AdminPageLayout>
  )
}

interface GameCellProps {
  report: ManagedReport
}

function GameCell(props: GameCellProps) {
  return (
    <div className="flex items-center">
      <div className="flex-shrink-0 h-16 w-20 flex justify-center items-center">
        <ImageRenderer
          src={getGameImageUrl(props.report.game)}
          alt={props.report.game.title}
          width={80}
          height={64}
          className="rounded-md object-contain max-h-16 max-w-20"
          unoptimized
        />
      </div>
      <div className="ml-4 flex-1 min-w-0">
        <Link
          href={`/games/${props.report.game.id}`}
          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          {props.report.game.title}
        </Link>
        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
          ID: {props.report.id.slice(0, 8)}...
        </p>
      </div>
    </div>
  )
}
