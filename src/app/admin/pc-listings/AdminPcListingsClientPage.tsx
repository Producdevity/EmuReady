'use client'

import * as z from 'zod'
import {
  ManageReportsAdminPage,
  useManageReportsState,
} from '@/app/admin/components/manage-reports'
import { PC_COLUMNS, PC_MEMORY_COLUMN } from '@/app/admin/components/report-hardware-columns'
import { FilterSelect } from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters } from '@/hooks/admin'
import { api } from '@/lib/api'
import { PcOs } from '@orm'

const HARDWARE_SORT_FIELDS = ['cpu', 'gpu', 'memorySize'] as const
const HARDWARE_COLUMNS = [...PC_COLUMNS, PC_MEMORY_COLUMN]

const OsFilterSchema = z.object({ os: z.union([z.enum(PcOs), z.literal('')]).catch('') })

const OS_FILTER_OPTIONS: { value: PcOs | ''; label: string }[] = [
  { value: '', label: 'All' },
  ...PC_OS_OPTIONS,
]

export default function AdminPcListingsClientPage() {
  const state = useManageReportsState(HARDWARE_SORT_FIELDS)
  const osFilter = useAdminFilters(state.table, OsFilterSchema)
  const reportsQuery = api.pcListings.getAll.useQuery(
    { ...state.queryInput, osFilter: osFilter.filters.os || undefined },
    { placeholderData: (previous) => previous },
  )
  const statsQuery = api.pcListings.stats.useQuery()

  return (
    <ManageReportsAdminPage
      reportType="pc"
      state={state}
      storageKey={storageKeys.columnVisibility.adminPcListings}
      hardwareColumns={HARDWARE_COLUMNS}
      hardwareFilters={{
        isActive: Boolean(osFilter.filters.os),
        clear: osFilter.clearAll,
        node: (
          <FilterSelect
            label="Operating system"
            options={OS_FILTER_OPTIONS}
            value={osFilter.filters.os}
            onChange={(value) => osFilter.setFilter('os', value)}
          />
        ),
      }}
      reports={reportsQuery.data?.pcListings}
      pagination={reportsQuery.data?.pagination}
      query={reportsQuery}
      stats={statsQuery.data}
    />
  )
}
