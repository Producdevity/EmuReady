'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import { POLLING_INTERVALS } from '@/data/constants'
import storageKeys from '@/data/storageKeys'
import { getCpuLabel } from '@/features/hardware/cpu/shared/cpu-format'
import { getGpuLabel } from '@/features/hardware/gpu/shared/gpu-format'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type PendingPcReport = RouterOutput['pcListings']['pending']['pcListings'][number]

const PC_COLUMNS: ReportHardwareColumn<PendingPcReport, 'cpu' | 'gpu'>[] = [
  {
    key: 'cpu',
    label: 'CPU',
    sortField: 'cpu',
    defaultVisible: true,
    render: (report) => getCpuLabel(report.cpu),
  },
  {
    key: 'gpu',
    label: 'GPU',
    sortField: 'gpu',
    defaultVisible: true,
    render: (report) => (report.gpu ? getGpuLabel(report.gpu) : 'Integrated'),
  },
]

function PcListingApprovalsClientPage() {
  const state = usePendingReportsState<'cpu' | 'gpu'>()
  const utils = api.useUtils()
  const pendingQuery = api.pcListings.pending.useQuery(state.queueInput)
  const statsQuery = api.pcListings.stats.useQuery(undefined, {
    refetchInterval: POLLING_INTERVALS.SHORT,
  })
  const previewQuery = api.pcListings.autoRejectRiskyPreview.useQuery(undefined, {
    enabled: state.canAutoReject && state.reviewRiskFilter.isRiskOnly,
  })
  const approve = api.pcListings.approve.useMutation()
  const reject = api.pcListings.reject.useMutation()
  const bulkApprove = api.pcListings.bulkApprove.useMutation()
  const bulkReject = api.pcListings.bulkReject.useMutation()
  const autoReject = api.pcListings.autoRejectRisky.useMutation()

  return (
    <PendingReportsAdminPage
      reportType="pc"
      state={state}
      storageKey={storageKeys.columnVisibility.adminPcListingApprovals}
      hardwareColumns={PC_COLUMNS}
      reportHref={(reportId) => `/pc-listings/${reportId}`}
      queue={{
        reports: pendingQuery.data?.pcListings ?? [],
        pagination: pendingQuery.data?.pagination,
        isPending: pendingQuery.isPending,
        errorMessage: pendingQuery.error
          ? `Error loading pending PC reports: ${pendingQuery.error.message}`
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
      approve={(pcListingId) => approve.mutateAsync({ pcListingId })}
      reject={(pcListingId, notes) => reject.mutateAsync({ pcListingId, notes })}
      bulkApprove={(pcListingIds) => bulkApprove.mutateAsync({ pcListingIds })}
      bulkReject={(pcListingIds, notes) => bulkReject.mutateAsync({ pcListingIds, notes })}
      autoReject={() => autoReject.mutateAsync()}
      isDeciding={approve.isPending || reject.isPending}
      isAutoRejecting={autoReject.isPending}
      refresh={() =>
        Promise.all([
          utils.pcListings.pending.invalidate(),
          utils.pcListings.getProcessed.invalidate(),
          utils.pcListings.get.invalidate(),
          utils.pcListings.stats.invalidate(),
          utils.pcListings.autoRejectRiskyPreview.invalidate(),
          utils.games.stats.invalidate(),
        ])
      }
    />
  )
}

export default PcListingApprovalsClientPage
