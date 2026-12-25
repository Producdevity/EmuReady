'use client'

import { CatalogPage } from '@/app/admin/components/catalog'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { SystemSortField } from '@/schemas/system'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Prisma } from '@orm'
import { SystemForm } from './components/SystemForm'

const SORTS = [
  { value: 'name:asc', label: 'Name' },
  { value: 'key:asc', label: 'Key' },
  { value: 'gamesCount:desc', label: 'Most games' },
  { value: 'gamesCount:asc', label: 'Fewest games' },
]

export default function AdminSystemsClientPage() {
  const table = useAdminTable({
    sortFields: SystemSortField.options,
    defaultSortField: 'name',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const utils = api.useUtils()
  const query = api.systems.get.useQuery(
    {
      search: table.debouncedSearch || null,
      sortField: table.sortField,
      sortDirection: table.sortDirection,
    },
    { placeholderData: (previous) => previous },
  )
  const stats = api.systems.stats.useQuery()
  const deleteSystem = api.systems.delete.useMutation()

  return (
    <CatalogPage
      title="Systems"
      noun="system"
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('system', stats.data?.total) },
              { value: stats.data?.withGames, label: 'with games' },
              { value: stats.data?.withoutGames, label: 'without games' },
            ]
      }
      entries={query.data}
      query={query}
      table={table}
      sortFields={SystemSortField.options}
      sorts={SORTS}
      searchLabel="Search systems"
      renderRow={(system) => ({
        title: system.name,
        detail: system.key,
        count: formatCountLabel('game', system._count.games),
      })}
      isInUse={(system) => system._count.games > 0}
      remove={(system) => deleteSystem.mutateAsync({ id: system.id })}
      refresh={() => utils.systems.invalidate()}
      renderForm={(control) => <SystemForm key={control.entry?.id ?? 'new'} control={control} />}
    />
  )
}
