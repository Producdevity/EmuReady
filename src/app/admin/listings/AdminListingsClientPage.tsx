'use client'

import {
  ManageReportsAdminPage,
  useManageReportsState,
} from '@/app/admin/components/manage-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import storageKeys from '@/data/storageKeys'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type HandheldReport = RouterOutput['listings']['getAllListings']['listings'][number]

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
  const utils = api.useUtils()
  const reportsQuery = api.listings.getAllListings.useQuery(state.queryInput)
  const statsQuery = api.listings.stats.useQuery()
  const deleteReport = api.listings.delete.useMutation({
    onSuccess: () =>
      Promise.all([utils.listings.getAllListings.invalidate(), utils.listings.stats.invalidate()]),
  })

  return (
    <ManageReportsAdminPage
      reportType="handheld"
      state={state}
      storageKey={storageKeys.columnVisibility.adminListings}
      hardwareColumns={HARDWARE_COLUMNS}
      reportHref={(id) => `/listings/${id}`}
      editHref={(id) => `/admin/listings/${id}/edit`}
      query={{
        reports: reportsQuery.data?.listings ?? [],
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

export default AdminListingsClientPage
