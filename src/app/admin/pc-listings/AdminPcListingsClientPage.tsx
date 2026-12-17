'use client'

import {
  ManageReportsAdminPage,
  useManageReportsState,
} from '@/app/admin/components/manage-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import { Select, type SelectChoice } from '@/components/ui'
import { PC_OS_LABELS, PC_OS_OPTIONS } from '@/data/pc-os'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters } from '@/hooks/admin'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { PcOs } from '@orm'

type PcReport = RouterOutput['pcListings']['getAll']['pcListings'][number]
type PcHardwareSortField = 'cpu' | 'gpu' | 'memorySize'

const OS_VALUES: readonly string[] = Object.values(PcOs)

function isPcOs(value: string): value is PcOs {
  return OS_VALUES.includes(value)
}

const OS_FILTER = {
  os: {
    parse: (value: string): PcOs | '' => (isPcOs(value) ? value : ''),
    serialize: (value: PcOs | '') => value,
    defaultValue: '' as const,
  },
}

const OS_FILTER_OPTIONS: SelectChoice<PcOs | ''>[] = [
  { value: '', label: 'All Operating Systems' },
  ...PC_OS_OPTIONS,
]

const HARDWARE_COLUMNS: ReportHardwareColumn<PcReport, PcHardwareSortField>[] = [
  {
    key: 'cpu',
    label: 'CPU',
    sortField: 'cpu',
    render: (report) => (
      <span className="font-medium">
        {report.cpu.brand.name} {report.cpu.modelName}
      </span>
    ),
  },
  {
    key: 'gpu',
    label: 'GPU',
    sortField: 'gpu',
    render: (report) =>
      report.gpu ? `${report.gpu.brand.name} ${report.gpu.modelName}` : 'Integrated Graphics',
  },
  {
    key: 'memory',
    label: 'System',
    sortField: 'memorySize',
    render: (report) => (
      <>
        <div className="font-medium">{report.memorySize}GB RAM</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          {PC_OS_LABELS[report.os]} {report.osVersion}
        </div>
      </>
    ),
  },
]

function AdminPcListingsClientPage() {
  const state = useManageReportsState<PcHardwareSortField>()
  const osFilter = useAdminFilters<{ os: PcOs | '' }>(state.table, OS_FILTER)
  const utils = api.useUtils()
  const reportsQuery = api.pcListings.getAll.useQuery({
    ...state.queryInput,
    osFilter: osFilter.filters.os || undefined,
  })
  const statsQuery = api.pcListings.stats.useQuery()
  const deleteReport = api.pcListings.delete.useMutation({
    onSuccess: () =>
      Promise.all([utils.pcListings.getAll.invalidate(), utils.pcListings.stats.invalidate()]),
  })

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
          <Select
            label="Operating System"
            hideLabel
            options={OS_FILTER_OPTIONS}
            value={osFilter.filters.os}
            onChange={(value) => osFilter.setFilter('os', value)}
            className="w-full sm:w-52"
          />
        ),
      }}
      reportHref={(id) => `/pc-listings/${id}`}
      editHref={(id) => `/admin/pc-listings/${id}/edit`}
      query={{
        reports: reportsQuery.data?.pcListings ?? [],
        pagination: reportsQuery.data?.pagination,
        isPending: reportsQuery.isPending,
        errorMessage: reportsQuery.error?.message,
        onRetry: () => void reportsQuery.refetch(),
      }}
      stats={{ data: statsQuery.data, isPending: statsQuery.isPending }}
      onDelete={(id) => deleteReport.mutateAsync({ id })}
    />
  )
}

export default AdminPcListingsClientPage
