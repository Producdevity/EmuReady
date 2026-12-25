import { CalendarClock, Code2, Copy, Gauge, RefreshCw, X } from 'lucide-react'
import { useState } from 'react'
import * as z from 'zod'
import {
  type AdminApiKey,
  formatLimit,
  getKeyName,
  getKeyStart,
  getKeyStatus,
  type NewKey,
} from '@/app/admin/api-access/api-key'
import { useKeyActions } from '@/app/admin/api-access/useKeyActions'
import { type AdminColumn, AdminTableView, type AdminTitleColumn } from '@/components/admin'
import {
  ActionMenuItem,
  Badge,
  FilterSelect,
  IconTile,
  LocalizedDate,
  Toggle,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ApiKeySortFieldSchema } from '@/schemas/apiAccess'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { LimitsDialog } from './LimitsDialog'

const FiltersSchema = z.object({
  includeRevoked: z.enum(['true']).nullable().catch(null),
  kind: z.enum(['system', 'user']).nullable().catch(null),
})

const KINDS = [
  { value: '', label: 'All' },
  { value: 'system', label: 'System keys' },
  { value: 'user', label: 'User keys' },
] as const

const getOwner = (key: AdminApiKey) => key.user.name ?? key.user.email

const TITLE_COLUMN: AdminTitleColumn<AdminApiKey> = {
  key: 'name',
  label: 'Key',
  width: 12,
  grow: 1.2,
  sortField: 'name',
  getTitle: (key) => ({
    title: getKeyName(key),
    detail: key.isSystemKey ? `System key, ${getOwner(key)}` : getOwner(key),
    leading: <IconTile icon={Code2} />,
  }),
}

const COLUMNS: AdminColumn<AdminApiKey>[] = [
  {
    key: 'status',
    label: 'Status',
    width: 6,
    inRow: 'trailing',
    render: (key) => {
      const status = getKeyStatus(key)
      return <Badge variant={status.variant}>{status.label}</Badge>
    },
  },
  {
    key: 'requests',
    label: 'Requests',
    width: 7,
    render: (key) => key.requestCount.toLocaleString('en'),
  },
  {
    key: 'monthlyQuota',
    label: 'Limit a month',
    width: 8,
    sortField: 'monthlyQuota',
    inRow: 'detail',
    render: (key) => (key.isSystemKey ? 'No limit' : formatLimit(key.monthlyQuota)),
  },
  {
    key: 'expires',
    label: 'Expires',
    width: 7.5,
    render: (key) =>
      key.expiresAt ? <LocalizedDate date={key.expiresAt} format="date" /> : 'Never',
  },
  {
    key: 'lastUsedAt',
    label: 'Last used',
    width: 8,
    sortField: 'lastUsedAt',
    isOptional: true,
    render: (key) =>
      key.lastUsedAt ? <LocalizedDate date={key.lastUsedAt} format="timeAgo" /> : 'Never',
  },
  {
    key: 'createdAt',
    label: 'Added',
    width: 7.5,
    sortField: 'createdAt',
    isOptional: true,
    render: (key) => <LocalizedDate date={key.createdAt} format="date" />,
  },
  {
    key: 'weeklyQuota',
    label: 'Limit a week',
    width: 7.5,
    isOptional: true,
    render: (key) => (key.isSystemKey ? 'No limit' : formatLimit(key.weeklyQuota)),
  },
  {
    key: 'burstQuota',
    label: 'Limit per minute',
    width: 9,
    isOptional: true,
    render: (key) => (key.isSystemKey ? 'No limit' : formatLimit(key.burstQuota)),
  },
  {
    key: 'prefix',
    label: 'Starts with',
    width: 10,
    isOptional: true,
    render: (key) => <code className="text-sm">{getKeyStart(key)}</code>,
  },
  {
    key: 'email',
    label: 'Email',
    width: 12,
    grow: 1,
    isOptional: true,
    render: (key) => key.user.email,
  },
]

interface Props {
  /** Only a Super Admin can change, replace or revoke a system key. */
  canChangeSystemKeys: boolean
  onNewKey: (key: NewKey) => void
}

export function KeysTable(props: Props) {
  const table = useAdminTable({
    sortFields: ApiKeySortFieldSchema.options,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const { replace, revoke } = useKeyActions(props.onNewKey)
  const [keyToLimit, setKeyToLimit] = useState<AdminApiKey | null>(null)
  const includeRevoked = filters.includeRevoked === 'true'
  const isFiltered = Boolean(table.debouncedSearch || filters.kind)
  const query = api.apiKeys.adminList.useQuery(
    {
      search: table.debouncedSearch || undefined,
      includeRevoked,
      isSystemKey: filters.kind ? filters.kind === 'system' : undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      page: table.page,
      limit: table.limit,
    },
    { placeholderData: (previous) => previous },
  )

  return (
    <>
      <AdminTableView
        label="API keys"
        table={table}
        titleColumn={TITLE_COLUMN}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminApiKeys}
        searchLabel="Search name, email or start of the key"
        filters={
          <>
            <FilterSelect
              label="Kind"
              options={KINDS}
              value={filters.kind ?? ''}
              onChange={(kind) => setFilter('kind', kind || null)}
            />
            <Toggle
              label="Show revoked and expired"
              checked={includeRevoked}
              onChange={(isOn) => setFilter('includeRevoked', isOn ? 'true' : null)}
            />
          </>
        }
        clear={{
          isActive: isFiltered || includeRevoked,
          onClear: () => {
            table.resetFilters()
            clearAll()
          },
        }}
        rows={query.data?.keys}
        getKey={(key) => key.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          isFiltered
            ? { title: 'No keys found', detail: 'Try another search or filter.' }
            : { title: 'No keys yet' }
        }
        getMenuLabel={(key) => `Actions for ${getKeyName(key)}`}
        renderMenu={(key) => {
          const canChange = !key.revokedAt && (!key.isSystemKey || props.canChangeSystemKeys)
          return (
            <>
              {canChange && (
                <ActionMenuItem
                  icon={key.isSystemKey ? CalendarClock : Gauge}
                  label={key.isSystemKey ? 'Edit expiry' : 'Edit limits'}
                  onSelect={() => setKeyToLimit(key)}
                />
              )}
              {canChange && (
                <ActionMenuItem
                  icon={RefreshCw}
                  label="Replace key"
                  onSelect={() => void replace(key)}
                />
              )}
              <ActionMenuItem
                icon={Copy}
                label="Copy start of the key"
                onSelect={() => copyToClipboard(`ERK.${key.prefix}`, 'the start of the key')}
              />
              {canChange && (
                <ActionMenuItem
                  icon={X}
                  label="Revoke"
                  isDanger
                  onSelect={() => void revoke(key)}
                />
              )}
            </>
          )
        }}
      />
      {keyToLimit && <LimitsDialog apiKey={keyToLimit} onClose={() => setKeyToLimit(null)} />}
    </>
  )
}
