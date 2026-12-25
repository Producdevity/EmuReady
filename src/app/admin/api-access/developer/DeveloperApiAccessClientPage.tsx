'use client'

import { Code2, ExternalLink, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { getKeyName, getKeyStart, getKeyStatus, type NewKey } from '@/app/admin/api-access/api-key'
import { AddKeyDialog } from '@/app/admin/api-access/components/AddKeyDialog'
import { KeyDetails } from '@/app/admin/api-access/components/KeyDetails'
import { NewKeyNotice } from '@/app/admin/api-access/components/NewKeyNotice'
import { useKeyActions } from '@/app/admin/api-access/useKeyActions'
import { AdminPage, AdminToolbar, SplitList } from '@/components/admin'
import { Badge, Button, FilterSelect, IconTile, Toggle } from '@/components/ui'
import { POLLING_INTERVALS } from '@/data/constants'
import { useAdminTable, useOpenEntry, useSortSelect } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ApiKeySortFieldSchema } from '@/schemas/apiAccess'
import { roleIncludesRole } from '@/utils/permission-system'
import { pluralize } from '@/utils/text'
import { Prisma, Role } from '@orm'

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'lastUsedAt:desc', label: 'Last used' },
  { value: 'name:asc', label: 'Name' },
  { value: 'monthlyQuota:desc', label: 'Highest limit' },
]

export default function DeveloperApiAccessClientPage() {
  const viewer = api.users.me.useQuery().data
  const canAddKeys = roleIncludesRole(viewer?.role, Role.ADMIN)
  const table = useAdminTable({
    sortFields: ApiKeySortFieldSchema.options,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
    defaultLimit: 10,
  })
  const sort = useSortSelect(table, ApiKeySortFieldSchema.options)
  const includeRevoked = table.additionalParams.includeRevoked === 'true'
  const stats = api.apiKeys.myStats.useQuery(undefined, {
    refetchInterval: POLLING_INTERVALS.LONG,
  })
  const query = api.apiKeys.listMine.useQuery(
    {
      search: table.debouncedSearch || undefined,
      includeRevoked,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      page: table.page,
      limit: table.limit,
    },
    { placeholderData: (previous) => previous },
  )
  const openEntry = useOpenEntry(query.data?.keys)
  const { current } = openEntry
  const [isAdding, setIsAdding] = useState(false)
  const [newKey, setNewKey] = useState<NewKey | null>(null)

  function showNewKey(key: NewKey) {
    setNewKey(key)
    openEntry.open(key.id)
  }
  const { replace, revoke, isBusy } = useKeyActions(showNewKey)

  return (
    <AdminPage
      title={canAddKeys ? 'Your API keys' : 'API access'}
      subtitle={canAddKeys ? undefined : 'Ask an admin for a new key.'}
      isHeaderHiddenOnPhone={openEntry.openId !== null}
      actions={
        <>
          <Button asChild variant="secondary" icon={ExternalLink}>
            <Link href="/docs/api">API documentation</Link>
          </Button>
          {canAddKeys && (
            <Button icon={Plus} onClick={() => setIsAdding(true)}>
              Add key
            </Button>
          )}
        </>
      }
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('key', stats.data?.total) },
              { value: stats.data?.active, label: 'active' },
              {
                value: stats.data?.recentRequests,
                label: `${pluralize('request', stats.data?.recentRequests)} in 24 hours`,
              },
            ]
      }
    >
      {newKey && <NewKeyNotice key={newKey.id} newKey={newKey} onDone={() => setNewKey(null)} />}
      <SplitList
        label="API keys"
        toolbar={
          <AdminToolbar
            search={{ value: table.search, onChange: table.setSearch, label: 'Search keys' }}
          >
            <FilterSelect label="Sort" options={SORT_OPTIONS} {...sort} />
            <Toggle
              label="Show revoked and expired"
              checked={includeRevoked}
              onChange={(isOn) => table.setAdditionalParam('includeRevoked', isOn ? 'true' : '')}
            />
          </AdminToolbar>
        }
        entries={query.data?.keys}
        renderRow={(key) => {
          const status = getKeyStatus(key)
          return {
            title: getKeyName(key),
            detail: getKeyStart(key),
            leading: <IconTile icon={Code2} />,
            trailing: <Badge variant={status.variant}>{status.label}</Badge>,
          }
        }}
        query={query}
        empty={
          table.debouncedSearch
            ? { title: 'No keys found', detail: 'Try another name.' }
            : { title: 'No keys yet', detail: 'Keys you get from an admin show here.' }
        }
        pagination={query.data?.pagination}
        onPageChange={table.setPage}
        openEntry={openEntry}
        backLabel="All keys"
        detail={
          current && (
            <KeyDetails
              key={current.id}
              apiKey={current}
              isBusy={isBusy}
              onReplace={() => void replace(current)}
              onRevoke={() => void revoke(current)}
            />
          )
        }
      />
      {isAdding && viewer && (
        <AddKeyDialog
          owner={{ id: viewer.id, name: viewer.name ?? viewer.email ?? 'You' }}
          canAddSystemKey={roleIncludesRole(viewer.role, Role.SUPER_ADMIN)}
          onClose={() => setIsAdding(false)}
          onAdded={showNewKey}
        />
      )}
    </AdminPage>
  )
}
