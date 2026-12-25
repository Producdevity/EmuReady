'use client'

import {
  ManageReportsAdminPage,
  useManageReportsState,
} from '@/app/admin/components/manage-reports'
import { HANDHELD_COLUMNS } from '@/app/admin/components/report-hardware-columns'
import storageKeys from '@/data/storageKeys'
import { api } from '@/lib/api'

const HARDWARE_SORT_FIELDS = ['device'] as const

export default function AdminListingsClientPage() {
  const state = useManageReportsState(HARDWARE_SORT_FIELDS)
  const reportsQuery = api.listings.getAll.useQuery(state.queryInput, {
    placeholderData: (previous) => previous,
  })
  const statsQuery = api.listings.stats.useQuery()

  return (
    <ManageReportsAdminPage
      reportType="handheld"
      state={state}
      storageKey={storageKeys.columnVisibility.adminListings}
      hardwareColumns={HANDHELD_COLUMNS}
      reports={reportsQuery.data?.listings}
      pagination={reportsQuery.data?.pagination}
      query={reportsQuery}
      stats={statsQuery.data}
    />
  )
}
