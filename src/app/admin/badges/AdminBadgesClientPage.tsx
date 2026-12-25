'use client'

import { z } from 'zod'
import { CatalogPage } from '@/app/admin/components/catalog'
import { FilterSelect } from '@/components/ui'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { BadgeSortField } from '@/schemas/badge'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Prisma } from '@orm'
import { BadgeDot } from './components/BadgeDot'
import { BadgeForm } from './components/BadgeForm'

const FiltersSchema = z.object({ status: z.enum(['active', 'off']).nullable().catch(null) })

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'off', label: 'Off' },
] as const
const SORTS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc', label: 'Oldest' },
  { value: 'updatedAt:desc', label: 'Last changed' },
  { value: 'name:asc', label: 'Name' },
]

export default function AdminBadgesClientPage() {
  const table = useAdminTable({
    sortFields: BadgeSortField.options,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const { filters, setFilter } = useAdminFilters(table, FiltersSchema)
  const utils = api.useUtils()
  const query = api.badges.get.useQuery(
    {
      page: table.page,
      limit: table.limit,
      search: table.debouncedSearch || undefined,
      isActive: filters.status ? filters.status === 'active' : undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
    },
    { placeholderData: (previous) => previous },
  )
  const stats = api.badges.stats.useQuery().data
  const deleteBadge = api.badges.delete.useMutation()

  return (
    <CatalogPage
      title="Badges"
      noun="badge"
      facts={[
        { value: stats?.total, label: pluralize('badge', stats?.total) },
        { value: stats?.active, label: 'active' },
        { value: stats?.inactive, label: 'off' },
        { value: stats?.totalAssignments, label: 'given to users' },
      ]}
      entries={query.data?.badges}
      query={query}
      pagination={query.data?.pagination}
      table={table}
      sortFields={BadgeSortField.options}
      sorts={SORTS}
      searchLabel="Search badges"
      filters={
        <FilterSelect
          label="Status"
          options={STATUS_OPTIONS}
          value={filters.status ?? ''}
          onChange={(status) => setFilter('status', status || null)}
        />
      }
      isFiltered={filters.status !== null}
      renderRow={(badge) => ({
        title: badge.name,
        detail: badge.isActive
          ? badge.description
          : ['Off', badge.description].filter(Boolean).join(', '),
        leading: <BadgeDot {...badge} />,
        count: formatCountLabel('user', badge._count.userBadges),
      })}
      isInUse={(badge) => badge._count.userBadges > 0}
      remove={(badge) => deleteBadge.mutateAsync({ id: badge.id })}
      refresh={() => utils.badges.invalidate()}
      canSelect
      renderForm={(control) => <BadgeForm key={control.entry?.id ?? 'new'} control={control} />}
    />
  )
}
