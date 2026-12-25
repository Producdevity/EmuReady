'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import * as z from 'zod'
import { AdminErrorState, AdminPage, AdminToolbar } from '@/components/admin'
import {
  Button,
  EmptyState,
  FilterSelect,
  ListSkeleton,
  SegmentedTabs,
  type SelectChoice,
} from '@/components/ui'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { pluralize } from '@/utils/text'
import { PermissionCategory } from '@orm'
import { PermissionDialog } from './components/PermissionDialog'
import { PermissionList } from './components/PermissionList'
import { RolePermissions } from './components/RolePermissions'
import { filterPermissions, GROUP_NAMES } from './permission-changes'

const TABS = [
  { id: 'roles', label: 'By role' },
  { id: 'list', label: 'List' },
] as const

const FiltersSchema = z.object({
  view: z.enum(['list']).nullable().catch(null),
  group: z.enum(PermissionCategory).nullable().catch(null),
})

const GROUP_OPTIONS: SelectChoice<PermissionCategory | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(PermissionCategory).map((value) => ({ value, label: GROUP_NAMES[value] })),
]

export default function AdminPermissionsClientPage() {
  const table = useAdminTable({ sortFields: [] })
  const { filters, setFilter } = useAdminFilters(table, FiltersSchema)
  const query = api.permissions.getPermissionMatrix.useQuery()
  const viewer = api.users.me.useQuery().data
  const canChange = hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_PERMISSIONS)
  const [isAdding, setIsAdding] = useState(false)
  const all = query.data?.permissions
  const shown =
    all && filterPermissions(all, { search: table.debouncedSearch, group: filters.group })
  const systemCount = all?.filter((permission) => permission.isSystem).length

  return (
    <AdminPage
      title="Permissions"
      subtitle={
        viewer && !canChange ? 'You can look at permissions, but not change them.' : undefined
      }
      actions={
        <>
          <SegmentedTabs
            tabs={TABS}
            activeTab={filters.view ?? 'roles'}
            onTabChange={(view) => setFilter('view', view === 'list' ? view : null)}
          />
          {canChange && (
            <Button icon={Plus} onClick={() => setIsAdding(true)}>
              Add permission
            </Button>
          )}
        </>
      }
      facts={[
        { value: all?.length, label: pluralize('permission', all?.length) },
        { value: systemCount, label: 'built in' },
        {
          value: all && systemCount !== undefined ? all.length - systemCount : undefined,
          label: 'added by staff',
        },
      ]}
    >
      <AdminToolbar
        search={{ value: table.search, onChange: table.setSearch, label: 'Search permissions' }}
      >
        <FilterSelect
          label="Group"
          options={GROUP_OPTIONS}
          value={filters.group ?? ''}
          onChange={(group) => setFilter('group', group || null)}
        />
      </AdminToolbar>
      {query.error && !shown ? (
        <AdminErrorState
          title="The permissions could not be loaded"
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : !shown ? (
        <ListSkeleton rows={8} />
      ) : filters.view === 'list' ? (
        <PermissionList permissions={shown} canChange={canChange} />
      ) : (
        <RolePermissions permissions={shown} canChange={canChange} />
      )}
      {shown?.length === 0 && (
        <EmptyState title="No permissions found" detail="Try another word or group." />
      )}
      {isAdding && <PermissionDialog onClose={() => setIsAdding(false)} />}
    </AdminPage>
  )
}
