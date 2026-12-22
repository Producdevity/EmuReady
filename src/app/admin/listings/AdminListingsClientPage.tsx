'use client'

import {
  ManageReportsAdminPage,
  useManageReportsState,
} from '@/app/admin/components/manage-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import { reportHref } from '@/data/report-kinds'
import storageKeys from '@/data/storageKeys'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type HandheldReport = RouterOutput['listings']['getAll']['listings'][number]

const HARDWARE_COLUMNS: ReportHardwareColumn<HandheldReport, 'device'>[] = [
  {
    key: 'device',
    label: 'Device',
    sortField: 'device',
    render: (report) => (
      <>
        <div className="font-medium">
          {report.device.brand.name} {report.device.modelName}
        </div>
        {report.device.soc && (
          <div className="text-xs text-gray-500 dark:text-gray-400">{report.device.soc.name}</div>
        )}
      </>
    ),
  },
]

function AdminListingsClientPage() {
  const state = useManageReportsState<'device'>()
  const reportsQuery = api.listings.getAll.useQuery(state.queryInput)
  const statsQuery = api.listings.stats.useQuery()

  return (
    <ManageReportsAdminPage
      reportType="handheld"
      state={state}
      storageKey={storageKeys.columnVisibility.adminListings}
      hardwareColumns={HARDWARE_COLUMNS}
      reportHref={(id) => reportHref('handheld', id)}
      editHref={(id) => `/admin/listings/${id}/edit`}
      query={{
        reports: reportsQuery.data?.listings ?? [],
        pagination: reportsQuery.data?.pagination,
        isPending: reportsQuery.isPending,
        errorMessage: reportsQuery.error?.message,
        onRetry: () => void reportsQuery.refetch(),
      }}
      stats={{ data: statsQuery.data, isPending: statsQuery.isPending }}
    />
  )
}

export default AdminListingsClientPage
