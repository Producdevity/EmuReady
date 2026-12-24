'use client'

import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import { SortableHeader } from '@/components/ui'
import { type UseColumnVisibilityReturn } from '@/hooks'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { type ApprovalStatus } from '@orm'
import { ProcessedReportRow } from './ProcessedReportRow'
import { type ProcessedReportAccessors } from './types'

interface Props<TReport, TSortField extends string> {
  table: UseAdminTableReturn<TSortField>
  reports: TReport[]
  hardwareColumns: ReportHardwareColumn<TReport, TSortField>[]
  columnVisibility: UseColumnVisibilityReturn
  accessors: ProcessedReportAccessors<TReport>
  reportLabel: string
  showSystemIcons: boolean
  isSystemIconsHydrated: boolean
  showEmulatorLogos: boolean
  isEmulatorLogosHydrated: boolean
  canEditReports: boolean
  canOverrideReports: boolean
  canViewUsers: boolean
  isOverridePending: boolean
  onOpenOverrideModal: (report: TReport, targetStatus: ApprovalStatus) => void
}

export function ProcessedReportsTable<TReport, TSortField extends string>(
  props: Props<TReport, TSortField>,
) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full">
        <thead className="bg-gray-50 dark:bg-gray-700">
          <tr>
            {props.columnVisibility.isColumnVisible('game') && (
              <SortableHeader
                label="Game"
                field="game.title"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.columnVisibility.isColumnVisible('system') && (
              <SortableHeader
                label="System"
                field="game.system.name"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.hardwareColumns.map(
              (column) =>
                props.columnVisibility.isColumnVisible(column.key) && (
                  <SortableHeader
                    key={column.key}
                    label={column.label}
                    field={column.sortField}
                    currentSortField={props.table.sortField}
                    currentSortDirection={props.table.sortDirection}
                    onSort={props.table.handleSort}
                    className="px-6 py-3 text-left"
                  />
                ),
            )}
            {props.columnVisibility.isColumnVisible('emulator') && (
              <SortableHeader
                label="Emulator"
                field="emulator.name"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.columnVisibility.isColumnVisible('author') && (
              <SortableHeader
                label="Author"
                field="author.name"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.columnVisibility.isColumnVisible('status') && (
              <SortableHeader
                label="Status"
                field="status"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.columnVisibility.isColumnVisible('processedBy') && (
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                Processed By
              </th>
            )}
            {props.columnVisibility.isColumnVisible('processedAt') && (
              <SortableHeader
                label="Processed"
                field="processedAt"
                currentSortField={props.table.sortField}
                currentSortDirection={props.table.sortDirection}
                onSort={props.table.handleSort}
                className="px-6 py-3 text-left"
              />
            )}
            {props.columnVisibility.isColumnVisible('actions') && (
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
          {props.reports.map((report) => (
            <ProcessedReportRow
              key={props.accessors.getId(report)}
              report={report}
              hardwareColumns={props.hardwareColumns}
              columnVisibility={props.columnVisibility}
              accessors={props.accessors}
              reportLabel={props.reportLabel}
              showSystemIcons={props.showSystemIcons}
              isSystemIconsHydrated={props.isSystemIconsHydrated}
              showEmulatorLogos={props.showEmulatorLogos}
              isEmulatorLogosHydrated={props.isEmulatorLogosHydrated}
              canEditReports={props.canEditReports}
              canOverrideReports={props.canOverrideReports}
              canViewUsers={props.canViewUsers}
              isOverridePending={props.isOverridePending}
              onOpenOverrideModal={props.onOpenOverrideModal}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
