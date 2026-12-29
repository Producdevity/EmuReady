'use client'

import * as z from 'zod'
import { type LogEntry } from '@/app/admin/components/log/log.types'
import { LogPage } from '@/app/admin/components/log/LogPage'
import { LogPersonLink } from '@/app/admin/components/log/LogPersonLink'
import { CopyValue, DATE_RANGE_FILTERS, DateRangeFilter, toDateInput } from '@/components/admin'
import { FilterSelect, type SelectChoice } from '@/components/ui'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { AuditLogSortField } from '@/schemas/audit'
import { type RouterOutput } from '@/types/trpc'
import { AuditAction, AuditEntityType } from '@orm'
import { AUDIT_ACTION_NAMES, AUDIT_KIND_NAMES, getAuditTitle } from './audit-entry'

type AuditLog = RouterOutput['auditLogs']['get']['logs'][number]

const FiltersSchema = z.object({
  action: z.enum(AuditAction).nullable().catch(null),
  kind: z.enum(AuditEntityType).nullable().catch(null),
  ...DATE_RANGE_FILTERS,
})

const ACTION_OPTIONS: SelectChoice<AuditAction | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(AuditAction).map((value) => ({ value, label: AUDIT_ACTION_NAMES[value] })),
]
const KIND_OPTIONS: SelectChoice<AuditEntityType | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(AuditEntityType).map((value) => ({ value, label: AUDIT_KIND_NAMES[value] })),
]
const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc', label: 'Oldest' },
  { value: 'action:asc', label: 'By action' },
  { value: 'entityType:asc', label: 'By kind' },
  { value: 'actorId:asc', label: 'By who did it' },
  { value: 'targetUserId:asc', label: 'By user' },
]

function toEntry(log: AuditLog): LogEntry {
  const actor = log.actor?.name ?? log.actor?.email ?? 'EmuReady'
  const facts: LogEntry['facts'] = [{ label: 'Kind', value: AUDIT_KIND_NAMES[log.entityType] }]
  if (log.entityId) {
    facts.push({ label: 'ID', value: <CopyValue label="ID" value={log.entityId} /> })
  }
  if (log.actor) facts.push({ label: 'Done by', value: <LogPersonLink person={log.actor} /> })
  if (log.targetUser) {
    facts.push({ label: 'User', value: <LogPersonLink person={log.targetUser} /> })
  }
  if (log.ipAddress) facts.push({ label: 'IP address', value: log.ipAddress })
  if (log.userAgent) facts.push({ label: 'Browser', value: log.userAgent })
  if (log.requestId) {
    facts.push({
      label: 'Request ID',
      value: <CopyValue label="request ID" value={log.requestId} />,
    })
  }

  return {
    id: log.id,
    title: getAuditTitle(log),
    detail: log.targetUser?.name ? `By ${actor}, user ${log.targetUser.name}` : `By ${actor}`,
    person: actor,
    date: log.createdAt,
    facts,
    data: log.metadata,
  }
}

export default function AdminAuditLogsClientPage() {
  const table = useAdminTable({
    sortFields: AuditLogSortField.options,
    defaultLimit: 50,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const summary = api.auditLogs.stats.useQuery().data?.summary
  const query = api.auditLogs.get.useQuery(
    {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      action: filters.action ?? undefined,
      entityType: filters.kind ?? undefined,
      ...toDateInput(filters),
    },
    { placeholderData: (previous) => previous },
  )

  return (
    <LogPage
      title="Audit log"
      facts={[
        { value: summary?.totalLogs, label: 'entries' },
        { value: summary?.logsLast24h, label: 'in 24 hours' },
        { value: summary?.logsLast7d, label: 'in 7 days' },
        { value: summary?.logsLast30d, label: 'in 30 days' },
      ]}
      table={table}
      sortFields={AuditLogSortField.options}
      sortOptions={SORT_OPTIONS}
      searchLabel="Search user, ID, IP address or browser"
      filters={
        <>
          <FilterSelect
            label="Action"
            options={ACTION_OPTIONS}
            value={filters.action ?? ''}
            onChange={(action) => setFilter('action', action || null)}
          />
          <FilterSelect
            label="Kind"
            options={KIND_OPTIONS}
            value={filters.kind ?? ''}
            onChange={(kind) => setFilter('kind', kind || null)}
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
