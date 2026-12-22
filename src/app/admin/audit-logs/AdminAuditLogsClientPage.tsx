'use client'

import { Shield } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import {
  AdminPageLayout,
  AdminStatsDisplay,
  AdminSearchFilters,
  AdminTableContainer,
  AdminTableNoResults,
} from '@/components/admin'
import {
  ColumnVisibilityControl,
  Button,
  LoadingSpinner,
  SortableHeader,
  Badge,
  Pagination,
  LocalizedDate,
  Code,
  Input,
  Select,
  type SelectChoice,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useColumnVisibility, type ColumnDefinition } from '@/hooks'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { formatEnumLabel } from '@/utils/format'
import { AuditAction, AuditEntityType, Prisma } from '@orm'

type AuditLogSortField = 'createdAt' | 'action' | 'entityType' | 'actorId' | 'targetUserId'

const AUDIT_LOG_COLUMNS: ColumnDefinition[] = [
  { key: 'id', label: 'ID', defaultVisible: false },
  { key: 'createdAt', label: 'Date', defaultVisible: true },
  { key: 'action', label: 'Action', defaultVisible: true },
  { key: 'entityType', label: 'Entity Type', defaultVisible: true },
  { key: 'entityId', label: 'Entity ID', defaultVisible: false },
  { key: 'actor', label: 'Actor', defaultVisible: true },
  { key: 'targetUser', label: 'Target User', defaultVisible: false },
  { key: 'ipAddress', label: 'IP', defaultVisible: false },
  { key: 'userAgent', label: 'User Agent', defaultVisible: false },
  { key: 'requestId', label: 'Request ID', defaultVisible: false },
  { key: 'metadata', label: 'Details', defaultVisible: false },
]

const ACTION_OPTIONS: SelectChoice<AuditAction | ''>[] = [
  { value: '', label: 'All Actions' },
  { value: AuditAction.CREATE, label: 'Create' },
  { value: AuditAction.UPDATE, label: 'Update' },
  { value: AuditAction.DELETE, label: 'Delete' },
  { value: AuditAction.RESTORE, label: 'Restore' },
  { value: AuditAction.ERASE, label: 'Erase' },
  { value: AuditAction.ARCHIVE, label: 'Archive' },
  { value: AuditAction.APPROVE, label: 'Approve' },
  { value: AuditAction.REJECT, label: 'Reject' },
  { value: AuditAction.ASSIGN, label: 'Assign' },
  { value: AuditAction.UNASSIGN, label: 'Unassign' },
  { value: AuditAction.BAN, label: 'Ban' },
  { value: AuditAction.UNBAN, label: 'Unban' },
]

const ENTITY_LABELS: Record<AuditEntityType, string> = {
  [AuditEntityType.USER]: 'User',
  [AuditEntityType.USER_BAN]: 'User Ban',
  [AuditEntityType.LISTING]: 'Handheld Report',
  [AuditEntityType.PC_LISTING]: 'PC Report',
  [AuditEntityType.GAME]: 'Game',
  [AuditEntityType.PERMISSION]: 'Permission',
  [AuditEntityType.COMMENT]: 'Comment',
  [AuditEntityType.REPORT]: 'User Report',
  [AuditEntityType.EMULATOR]: 'Emulator',
  [AuditEntityType.VOTE]: 'Vote',
  [AuditEntityType.OTHER]: 'Other',
}

const ENTITY_OPTIONS: SelectChoice<AuditEntityType | ''>[] = [
  { value: '', label: 'All Entities' },
  ...Object.values(AuditEntityType).map((value) => ({ value, label: ENTITY_LABELS[value] })),
]

function getActionBadgeVariant(action: AuditAction) {
  switch (action) {
    case AuditAction.CREATE:
      return 'success' as const
    case AuditAction.UPDATE:
    case AuditAction.RESTORE:
      return 'info' as const
    case AuditAction.DELETE:
    case AuditAction.ERASE:
    case AuditAction.ARCHIVE:
      return 'danger' as const
    case AuditAction.APPROVE:
      return 'primary' as const
    case AuditAction.REJECT:
      return 'warning' as const
    case AuditAction.ASSIGN:
      return 'success' as const
    case AuditAction.UNASSIGN:
      return 'default' as const
    case AuditAction.BAN:
      return 'danger' as const
    case AuditAction.UNBAN:
      return 'info' as const
    default:
      return 'default' as const
  }
}

function AdminAuditLogsClientPage() {
  const table = useAdminTable<AuditLogSortField>({
    defaultLimit: 50,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })

  const [selectedAction, setSelectedAction] = useState<AuditAction | ''>('')
  const [selectedEntity, setSelectedEntity] = useState<AuditEntityType | ''>('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const columnVisibility = useColumnVisibility(AUDIT_LOG_COLUMNS, {
    storageKey: storageKeys.columnVisibility.adminAuditLogs,
  })

  const statsQuery = api.auditLogs.stats.useQuery()

  const logsQuery = api.auditLogs.get.useQuery({
    page: table.page,
    limit: table.limit,
    sortField: table.sortField ?? undefined,
    sortDirection: table.sortDirection ?? undefined,
    search: table.debouncedSearch || undefined,
    action: selectedAction || undefined,
    entityType: selectedEntity || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })

  const logs = logsQuery.data?.logs ?? []
  const pagination = logsQuery.data?.pagination

  if (logsQuery.isPending) return <LoadingSpinner />

  return (
    <AdminPageLayout
      title="Audit Logs"
      description="System-wide audit trail for sensitive operations"
      headerActions={
        <>
          <Button variant="ghost" size="sm" icon={Shield} asChild>
            <Link href={ADMIN_ROUTES.PERMISSION_LOGS}>Permission Logs</Link>
          </Button>
          <ColumnVisibilityControl
            columns={AUDIT_LOG_COLUMNS}
            columnVisibility={columnVisibility}
          />
        </>
      }
    >
      <AdminStatsDisplay
        stats={[
          {
            label: 'Total Logs',
            value: statsQuery.data?.summary.totalLogs,
            color: 'blue' as const,
          },
          {
            label: 'Last 24h',
            value: statsQuery.data?.summary.logsLast24h,
            color: 'green' as const,
          },
          {
            label: 'Last 7 days',
            value: statsQuery.data?.summary.logsLast7d,
            color: 'purple' as const,
          },
          {
            label: 'Last 30 days',
            value: statsQuery.data?.summary.logsLast30d,
            color: 'yellow' as const,
          },
        ]}
        isLoading={statsQuery.isPending}
      />

      <AdminSearchFilters<AuditLogSortField>
        table={table}
        searchPlaceholder="Search by actor, target, entity ID, request, IP, user agent..."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          <Select
            label="Action"
            hideLabel
            options={ACTION_OPTIONS}
            value={selectedAction}
            onChange={(action) => {
              setSelectedAction(action)
              table.setPage(1)
            }}
          />
          <Select
            label="Entity"
            hideLabel
            options={ENTITY_OPTIONS}
            value={selectedEntity}
            onChange={(entity) => {
              setSelectedEntity(entity)
              table.setPage(1)
            }}
          />
          <Input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(event) => {
              setDateFrom(event.target.value)
              table.setPage(1)
            }}
          />
          <Input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(event) => {
              setDateTo(event.target.value)
              table.setPage(1)
            }}
          />
        </div>
      </AdminSearchFilters>

      <AdminTableContainer>
        {logs.length === 0 ? (
          <AdminTableNoResults
            hasQuery={
              !!table.search || !!selectedAction || !!selectedEntity || !!dateFrom || !!dateTo
            }
            queryTitle="No audit logs found matching your criteria."
            title="No audit logs found."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {columnVisibility.isColumnVisible('id') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      ID
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('createdAt') && (
                    <SortableHeader
                      label="Date"
                      field="createdAt"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('action') && (
                    <SortableHeader
                      label="Action"
                      field="action"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('entityType') && (
                    <SortableHeader
                      label="Entity Type"
                      field="entityType"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('entityId') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Entity ID
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('actor') && (
                    <SortableHeader
                      label="Actor"
                      field="actorId"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('targetUser') && (
                    <SortableHeader
                      label="Target User"
                      field="targetUserId"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('ipAddress') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      IP
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('userAgent') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      User Agent
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('requestId') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Request ID
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('metadata') && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Details
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                  >
                    {columnVisibility.isColumnVisible('id') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        <Code label={log.id} maxLength={8} />
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('createdAt') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        <div>
                          <LocalizedDate date={log.createdAt} format="date" />
                          <div className="text-xs">
                            <LocalizedDate
                              date={log.createdAt}
                              format="dateTime"
                              className="text-xs"
                            />
                          </div>
                        </div>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('action') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Badge variant={getActionBadgeVariant(log.action)}>
                          {formatEnumLabel(log.action)}
                        </Badge>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('entityType') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        {ENTITY_LABELS[log.entityType]}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('entityId') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
                        {log.entityId?.slice(0, 8) || ''}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('actor') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                        <div className="font-medium">{log.actor?.name || 'Unknown'}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {log.actor?.email}
                        </div>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('targetUser') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                        <div className="font-medium">{log.targetUser?.name || ''}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {log.targetUser?.email || ''}
                        </div>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('ipAddress') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {log.ipAddress || ''}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('userAgent') && (
                      <td
                        className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate"
                        title={log.userAgent || ''}
                      >
                        {log.userAgent || ''}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('requestId') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
                        {log.requestId || ''}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('metadata') && (
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 max-w-xs">
                        {log.metadata && (
                          <details className="cursor-pointer">
                            <summary className="text-blue-600 dark:text-blue-400 hover:underline">
                              View Details
                            </summary>
                            <pre className="mt-2 text-xs bg-gray-100 dark:bg-gray-700 p-2 rounded overflow-auto">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </details>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminTableContainer>

      {pagination && pagination.pages > 1 && (
        <Pagination
          page={table.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={(newPage) => table.setPage(newPage)}
        />
      )}
    </AdminPageLayout>
  )
}

export default AdminAuditLogsClientPage
