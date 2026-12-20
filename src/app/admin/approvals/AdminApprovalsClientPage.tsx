'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import { POLLING_INTERVALS } from '@/data/constants'
import storageKeys from '@/data/storageKeys'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type PendingHandheldReport = RouterOutput['listings']['getPending']['listings'][number]

const HANDHELD_COLUMNS: ReportHardwareColumn<PendingHandheldReport, 'device'>[] = [
  {
    key: 'device',
    label: 'Device',
    sortField: 'device',
    defaultVisible: true,
    render: (report) => `${report.device.brand.name} ${report.device.modelName}`,
  },
]

function AdminApprovalsClientPage() {
  const state = usePendingReportsState<'device'>()
  const utils = api.useUtils()
  const pendingQuery = api.listings.getPending.useQuery(state.queueInput)
  const statsQuery = api.listings.stats.useQuery(undefined, {
    refetchInterval: POLLING_INTERVALS.SHORT,
  })
  const previewQuery = api.listings.autoRejectRiskyListingsPreview.useQuery(undefined, {
    enabled: state.canAutoReject && state.reviewRiskFilter.isRiskOnly,
  })
  const approve = api.listings.approveListing.useMutation()
  const reject = api.listings.rejectListing.useMutation()
  const bulkApprove = api.listings.bulkApproveListing.useMutation()
  const bulkReject = api.listings.bulkRejectListing.useMutation()
  const autoReject = api.listings.autoRejectRiskyListings.useMutation()

  return (
    <PendingReportsAdminPage
      reportType="handheld"
      state={state}
      storageKey={storageKeys.columnVisibility.adminApprovals}
      hardwareColumns={HANDHELD_COLUMNS}
      reportHref={(reportId) => `/listings/${reportId}`}
      queue={{
        reports: pendingQuery.data?.listings ?? [],
        pagination: pendingQuery.data?.pagination,
        isPending: pendingQuery.isPending,
        errorMessage: pendingQuery.error
          ? `Error loading pending handheld reports: ${pendingQuery.error.message}`
          : null,
        onRetry: () => void pendingQuery.refetch(),
      }}
      stats={{ data: statsQuery.data, isPending: statsQuery.isPending }}
      autoRejectPreview={{
        eligibleCount: previewQuery.data?.eligibleCount,
        reviewRiskQueueCount: previewQuery.data?.reviewRiskQueueCount,
        isPending: previewQuery.isPending,
        isError: previewQuery.isError,
      }}
      approve={(listingId) => approve.mutateAsync({ listingId })}
      reject={(listingId, notes) => reject.mutateAsync({ listingId, notes })}
      bulkApprove={(listingIds) => bulkApprove.mutateAsync({ listingIds })}
      bulkReject={(listingIds, notes) => bulkReject.mutateAsync({ listingIds, notes })}
      autoReject={() => autoReject.mutateAsync()}
      isDeciding={approve.isPending || reject.isPending}
      isAutoRejecting={autoReject.isPending}
      refresh={() =>
        Promise.all([
          utils.listings.getPending.invalidate(),
          utils.listings.getProcessed.invalidate(),
          utils.listings.get.invalidate(),
          utils.listings.stats.invalidate(),
          utils.listings.autoRejectRiskyListingsPreview.invalidate(),
          utils.games.stats.invalidate(),
        ])
      }
    />
  )
}

export default AdminApprovalsClientPage
