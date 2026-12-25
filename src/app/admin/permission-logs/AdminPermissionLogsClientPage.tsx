'use client'

import { Shield } from 'lucide-react'
import Link from 'next/link'
import * as z from 'zod'
import { type LogEntry } from '@/app/admin/components/log/log.types'
import { LogPage } from '@/app/admin/components/log/LogPage'
import { LogPersonLink } from '@/app/admin/components/log/LogPersonLink'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { DATE_RANGE_FILTERS, DateRangeFilter, toDateInput } from '@/components/admin'
import { Button, FilterSelect, type SelectChoice } from '@/components/ui'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { PermissionLogSortField } from '@/schemas/permission'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { PermissionActionType, Role } from '@orm'
import { getPermissionLogTitle, PERMISSION_ACTION_NAMES } from './permission-entry'

type PermissionLog = RouterOutput['permissionLogs']['get']['logs'][number]

const FiltersSchema = z.object({
  action: z.enum(PermissionActionType).nullable().catch(null),
  role: z.enum(Role).nullable().catch(null),
  ...DATE_RANGE_FILTERS,
})

const ACTION_OPTIONS: SelectChoice<PermissionActionType | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(PermissionActionType).map((value) => ({
    value,
    label: PERMISSION_ACTION_NAMES[value],
  })),
]
const ROLE_OPTIONS: SelectChoice<Role | ''>[] = [
  { value: '', label: 'All' },
  ...ROLE_HIERARCHY.map((value) => ({ value, label: formatUserRole(value) })),
]
const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc', label: 'Oldest' },
  { value: 'action:asc', label: 'By action' },
  { value: 'userId:asc', label: 'By who did it' },
  { value: 'targetRole:asc', label: 'By role' },
]

function toEntry(log: PermissionLog): LogEntry {
  const person = log.user?.name ?? log.user?.email ?? 'EmuReady'
  const facts: LogEntry['facts'] = [{ label: 'Action', value: PERMISSION_ACTION_NAMES[log.action] }]
  if (log.permission) {
    facts.push({ label: 'Permission', value: `${log.permission.label}, ${log.permission.key}` })
  }
  if (log.targetRole) facts.push({ label: 'Role', value: formatUserRole(log.targetRole) })
  if (log.user) facts.push({ label: 'Done by', value: <LogPersonLink person={log.user} /> })

  return {
    id: log.id,
    title: getPermissionLogTitle(log),
    detail: log.targetRole
      ? `By ${person}, role ${formatUserRole(log.targetRole)}`
      : `By ${person}`,
    person,
    date: log.createdAt,
    facts,
    data: log.metadata,
  }
}

export default function AdminPermissionLogsClientPage() {
  const table = useAdminTable({
    sortFields: PermissionLogSortField.options,
    defaultLimit: 50,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const summary = api.permissionLogs.stats.useQuery().data?.summary
  const query = api.permissionLogs.get.useQuery(
    {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      action: filters.action ?? undefined,
      targetRole: filters.role ?? undefined,
      ...toDateInput(filters),
    },
    { placeholderData: (previous) => previous },
  )

  return (
    <LogPage
      title="Permission log"
      actions={
        <Button asChild variant="secondary" icon={Shield}>
          <Link href={ADMIN_ROUTES.PERMISSIONS}>View permissions</Link>
        </Button>
      }
      facts={[
        { value: summary?.totalLogs, label: 'entries' },
        { value: summary?.logsLast24h, label: 'in 24 hours' },
        { value: summary?.logsLast7d, label: 'in 7 days' },
        { value: summary?.logsLast30d, label: 'in 30 days' },
      ]}
      table={table}
      sortFields={PermissionLogSortField.options}
      sortOptions={SORT_OPTIONS}
      searchLabel="Search user or permission"
      filters={
        <>
          <FilterSelect
            label="Action"
            options={ACTION_OPTIONS}
            value={filters.action ?? ''}
            onChange={(action) => setFilter('action', action || null)}
          />
          <FilterSelect
            label="Role"
            options={ROLE_OPTIONS}
            value={filters.role ?? ''}
            onChange={(role) => setFilter('role', role || null)}
          />
          <DateRangeFilter
            value={filters}
            onChange={({ from, to }) => {
              setFilter('from', from)
              setFilter('to', to)
            }}
          />
        </>
      }
      hasFilter={Object.values(filters).some(Boolean)}
      onClearFilters={clearAll}
      entries={query.data?.logs.map(toEntry)}
      query={query}
      pagination={query.data?.pagination}
    />
  )
}
