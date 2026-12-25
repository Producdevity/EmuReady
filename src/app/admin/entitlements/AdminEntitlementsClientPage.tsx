'use client'

import { Copy, Eye, FileDown, Plus, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getUserName } from '@/app/admin/utils/user-name'
import {
  type AdminColumn,
  AdminPage,
  AdminTableView,
  type AdminTitleColumn,
} from '@/components/admin'
import {
  ActionMenuItem,
  Avatar,
  Badge,
  Button,
  FilterSelect,
  LocalizedDate,
  type SelectChoice,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { EntitlementSortField } from '@/schemas/entitlementsAdmin'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { EntitlementSource, EntitlementStatus, Prisma } from '@orm'
import { AddEntitlementDialog } from './components/AddEntitlementDialog'
import { EntitlementDialog } from './components/EntitlementDialog'
import { type Entitlement, SOURCE_NAMES, STATUSES } from './entitlement'
import { useEntitlementActions } from './useEntitlementActions'
import { useExportEntitlements } from './useExportEntitlements'

const FiltersSchema = z.object({
  source: z.enum(EntitlementSource).nullable().catch(null),
  status: z.enum(EntitlementStatus).nullable().catch(null),
})

const SOURCE_OPTIONS: SelectChoice<EntitlementSource | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(EntitlementSource).map((value) => ({ value, label: SOURCE_NAMES[value] })),
]
const STATUS_OPTIONS: SelectChoice<EntitlementStatus | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(EntitlementStatus).map((value) => ({ value, label: STATUSES[value].label })),
]

const TITLE_COLUMN: AdminTitleColumn<Entitlement> = {
  key: 'user',
  label: 'User',
  width: 11,
  grow: 1,
  sortField: 'userName',
  getTitle: ({ user }) => ({
    title: user.name ?? user.email ?? 'No name',
    leading: <Avatar name={user.name ?? user.email} />,
    href: `${ADMIN_ROUTES.USERS}/${user.id}`,
  }),
}

const COLUMNS: AdminColumn<Entitlement>[] = [
  {
    key: 'email',
    label: 'Email',
    width: 13,
    grow: 1,
    sortField: 'userEmail',
    isOptional: true,
    render: ({ user }) => user.email,
  },
  {
    key: 'source',
    label: 'Source',
    width: 9.5,
    sortField: 'source',
    inRow: 'detail',
    render: ({ source }) => SOURCE_NAMES[source],
  },
  {
    key: 'reference',
    label: 'Reference',
    width: 11,
    grow: 1,
    render: ({ referenceId }) => referenceId,
  },
  {
    key: 'grantedAt',
    label: 'Added',
    width: 7.5,
    sortField: 'grantedAt',
    inRow: 'detail',
    render: ({ grantedAt }) => <LocalizedDate date={grantedAt} format="date" />,
  },
  {
    key: 'revokedAt',
    label: 'Revoked',
    width: 7.5,
    sortField: 'revokedAt',
    isOptional: true,
    render: ({ revokedAt }) => revokedAt && <LocalizedDate date={revokedAt} format="date" />,
  },
  {
    key: 'status',
    label: 'Status',
    width: 7,
    sortField: 'status',
    inRow: 'trailing',
    render: ({ status }) => (
      <Badge variant={STATUSES[status].variant}>{STATUSES[status].label}</Badge>
    ),
  },
]

export default function AdminEntitlementsClientPage() {
  const table = useAdminTable({
    sortFields: EntitlementSortField.options,
    defaultSortField: 'grantedAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const { revoke, restore } = useEntitlementActions()
  const { exportEntitlements, isExporting } = useExportEntitlements()
  const [isAdding, setIsAdding] = useState(false)
  const [opened, setOpened] = useState<Entitlement | null>(null)
  const stats = api.adminEntitlements.stats.useQuery({}).data
  const filter = {
    search: table.debouncedSearch || undefined,
    source: filters.source ?? undefined,
    status: filters.status ?? undefined,
    sortField: table.sortField ?? undefined,
    sortDirection: table.sortDirection ?? undefined,
  }
  const query = api.adminEntitlements.list.useQuery(
    { ...filter, page: table.page, limit: table.limit },
    { placeholderData: (previous) => previous },
  )
  const isFiltered = Boolean(table.debouncedSearch || filters.source || filters.status)
  const countFrom = (source: EntitlementSource) => stats && (stats.sourceCounts[source] ?? 0)

  return (
    <AdminPage
      title="Entitlements"
      subtitle="Who can download beta versions of the Android app."
      facts={[
        { value: stats?.active, label: 'active' },
        { value: countFrom(EntitlementSource.PLAY), label: 'from Google Play' },
        { value: countFrom(EntitlementSource.PATREON), label: 'from Patreon' },
        { value: countFrom(EntitlementSource.MANUAL), label: 'added by EmuReady' },
        { value: stats?.revoked, label: 'revoked' },
      ]}
      actions={
        <>
          <Button
            variant="secondary"
            icon={FileDown}
            isLoading={isExporting}
            onClick={() => void exportEntitlements(filter)}
          >
            Export CSV
          </Button>
          <Button icon={Plus} onClick={() => setIsAdding(true)}>
            Add entitlement
          </Button>
        </>
      }
    >
      <AdminTableView
        label="Entitlements"
        table={table}
        titleColumn={TITLE_COLUMN}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminEntitlements}
        searchLabel="Search user or reference"
        filters={
          <>
            <FilterSelect
              label="Source"
              options={SOURCE_OPTIONS}
              value={filters.source ?? ''}
              onChange={(source) => setFilter('source', source || null)}
            />
            <FilterSelect
              label="Status"
              options={STATUS_OPTIONS}
              value={filters.status ?? ''}
              onChange={(status) => setFilter('status', status || null)}
            />
          </>
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.resetFilters()
            clearAll()
          },
        }}
        rows={query.data?.items}
        getKey={(entitlement) => entitlement.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          isFiltered
            ? { title: 'No entitlements found', detail: 'Try another search or filter.' }
            : { title: 'No entitlements yet' }
        }
        getMenuLabel={({ user }) => `Actions for the entitlement of ${getUserName(user)}`}
        renderMenu={(entitlement) => (
          <>
            <ActionMenuItem
              icon={Eye}
              label="View details"
              onSelect={() => setOpened(entitlement)}
            />
            {entitlement.referenceId && (
              <ActionMenuItem
                icon={Copy}
                label="Copy reference"
                onSelect={() => copyToClipboard(entitlement.referenceId ?? '', 'the reference')}
              />
            )}
            {entitlement.status === EntitlementStatus.ACTIVE ? (
              <ActionMenuItem
                icon={X}
                label="Revoke"
                isDanger
                onSelect={() => void revoke(entitlement.id, getUserName(entitlement.user))}
              />
            ) : (
              <ActionMenuItem
                icon={RotateCcw}
                label="Restore"
                onSelect={() => void restore(entitlement.id)}
              />
            )}
          </>
        )}
      />
      {isAdding && <AddEntitlementDialog onClose={() => setIsAdding(false)} />}
      {opened && <EntitlementDialog entitlement={opened} onClose={() => setOpened(null)} />}
    </AdminPage>
  )
}
