'use client'

import { BrandFilter, CatalogPage } from '@/app/admin/components/catalog'
import { getDeleteNote } from '@/app/admin/utils'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { DeviceSortField } from '@/schemas/device'
import { brandedName } from '@/utils/hardware-label'
import { getSocLabel } from '@/utils/soc-label'
import { formatCountLabel, pluralize } from '@/utils/text'
import { DeviceForm } from './components/DeviceForm'

const SORTS = [
  { value: 'brand:asc', label: 'Brand' },
  { value: 'modelName:asc', label: 'Model' },
  { value: 'soc:asc', label: 'Chip' },
  { value: 'listings:desc', label: 'Most reports' },
  { value: 'listings:asc', label: 'Fewest reports' },
]

export default function AdminDevicesClientPage() {
  const table = useAdminTable({
    sortFields: DeviceSortField.options,
    defaultSortField: 'brand',
    defaultSortDirection: 'asc',
  })
  const { brandId } = table.additionalParams
  const utils = api.useUtils()
  const query = api.devices.get.useQuery(
    {
      search: table.debouncedSearch || null,
      sortField: table.sortField,
      sortDirection: table.sortDirection,
      limit: table.limit,
      page: table.page,
      brandId: brandId || null,
    },
    { placeholderData: (previous) => previous },
  )
  const stats = api.devices.stats.useQuery()
  const deleteDevice = api.devices.delete.useMutation()

  return (
    <CatalogPage
      title="Devices"
      noun="device"
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('device', stats.data?.total) },
              { value: stats.data?.withListings, label: 'with reports' },
              { value: stats.data?.withoutListings, label: 'without reports' },
            ]
      }
      entries={query.data?.devices}
      query={query}
      pagination={query.data?.pagination}
      table={table}
      sortFields={DeviceSortField.options}
      sorts={SORTS}
      searchLabel="Search devices or brands"
      filters={
        <BrandFilter value={brandId} onChange={(id) => table.setAdditionalParam('brandId', id)} />
      }
      isFiltered={Boolean(brandId)}
      renderRow={(device) => ({
        title: brandedName(device),
        detail: device.soc ? getSocLabel(device.soc) : 'No chip',
        count: formatCountLabel('report', device._count.listings),
      })}
      deleteNote={getDeleteNote('device')}
      isInUse={(device) => device._count.listings > 0}
      remove={(device) => deleteDevice.mutateAsync({ id: device.id })}
      refresh={() => utils.devices.invalidate()}
      renderForm={(control) => <DeviceForm key={control.entry?.id ?? 'new'} control={control} />}
    />
  )
}
