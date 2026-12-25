'use client'

import { CatalogPage } from '@/app/admin/components/catalog'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { DeviceBrandSortField } from '@/schemas/deviceBrand'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Prisma } from '@orm'
import { BrandForm } from './components/BrandForm'

const SORTS = [
  { value: 'name:asc', label: 'Name' },
  { value: 'devicesCount:desc', label: 'Most devices' },
  { value: 'devicesCount:asc', label: 'Fewest devices' },
]

export default function AdminBrandsClientPage() {
  const table = useAdminTable({
    sortFields: DeviceBrandSortField.options,
    defaultSortField: 'name',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const utils = api.useUtils()
  const query = api.deviceBrands.get.useQuery(
    {
      search: table.debouncedSearch || undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      limit: LOOKUP_PAGINATION.MAX_LIMIT,
    },
    { placeholderData: (previous) => previous },
  )
  const stats = api.deviceBrands.stats.useQuery()
  const deleteBrand = api.deviceBrands.delete.useMutation()

  function refresh() {
    return Promise.all([
      utils.deviceBrands.invalidate(),
      utils.devices.invalidate(),
      utils.cpus.invalidate(),
      utils.gpus.invalidate(),
    ])
  }

  return (
    <CatalogPage
      title="Brands"
      noun="brand"
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('brand', stats.data?.total) },
              { value: stats.data?.withDevices, label: 'with devices' },
              { value: stats.data?.withoutDevices, label: 'without devices' },
            ]
      }
      entries={query.data}
      query={query}
      table={table}
      sortFields={DeviceBrandSortField.options}
      sorts={SORTS}
      searchLabel="Search brands"
      renderRow={(brand) => ({
        title: brand.name,
        count: formatCountLabel('device', brand._count.devices),
      })}
      isInUse={(brand) => brand._count.devices > 0}
      remove={(brand) => deleteBrand.mutateAsync({ id: brand.id })}
      refresh={refresh}
      renderForm={(control) => <BrandForm key={control.entry?.id ?? 'new'} control={control} />}
    />
  )
}
