'use client'

import { CatalogPage } from '@/app/admin/components/catalog'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { SoCSortField } from '@/schemas/soc'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Prisma } from '@orm'
import { SocForm } from './components/SocForm'

const SORTS = [
  { value: 'name:asc', label: 'Name' },
  { value: 'manufacturer:asc', label: 'Maker' },
  { value: 'devicesCount:desc', label: 'Most devices' },
  { value: 'devicesCount:asc', label: 'Fewest devices' },
]

export default function AdminSoCsClientPage() {
  const table = useAdminTable({
    sortFields: SoCSortField.options,
    defaultSortField: 'name',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const utils = api.useUtils()
  const query = api.socs.get.useQuery(
    {
      search: table.debouncedSearch || undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      limit: table.limit,
      page: table.page,
    },
    { placeholderData: (previous) => previous },
  )
  const stats = api.socs.stats.useQuery()
  const deleteSoc = api.socs.delete.useMutation()

  return (
    <CatalogPage
      title="Chips"
      noun="chip"
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('chip', stats.data?.total) },
              { value: stats.data?.withDevices, label: 'with devices' },
              { value: stats.data?.withoutDevices, label: 'without devices' },
            ]
      }
      entries={query.data?.socs}
      query={query}
      pagination={query.data?.pagination}
      table={table}
      sortFields={SoCSortField.options}
      sorts={SORTS}
      searchLabel="Search chips"
      renderRow={(soc) => ({
        title: soc.name,
        detail: soc.manufacturer,
        count: formatCountLabel('device', soc._count.devices),
      })}
      isInUse={(soc) => soc._count.devices > 0}
      remove={(soc) => deleteSoc.mutateAsync({ id: soc.id })}
      refresh={() => Promise.all([utils.socs.invalidate(), utils.devices.invalidate()])}
      renderForm={(control) => <SocForm key={control.entry?.id ?? 'new'} control={control} />}
    />
  )
}
