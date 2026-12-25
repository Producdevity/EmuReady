'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { POLLING_INTERVALS } from '@/data/constants'
import { api } from '@/lib/api'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { brandedName } from '@/utils/hardware-label'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { DeviceRatings } from './DeviceRatings'

export default function AdminApprovalsClientPage() {
  const state = usePendingReportsState(['device'])
  const utils = api.useUtils()
  const pendingQuery = api.listings.getPending.useQuery(state.queueInput, {
    placeholderData: (previous) => previous,
  })
  const riskyQuery = api.listings.getPending.useQuery({
    page: 1,
    limit: 1,
    riskFilter: REVIEW_RISK_FILTERS.RISKY,
  })
  const statsQuery = api.listings.stats.useQuery(undefined, {
    enabled: hasPermission(state.currentUser?.permissions, PERMISSIONS.VIEW_STATISTICS),
    refetchInterval: POLLING_INTERVALS.SHORT,
  })
  const previewQuery = api.listings.autoRejectRiskyPreview.useQuery(undefined, {
    enabled: state.canAutoReject && state.isRiskOnly,
  })
  const approve = api.listings.approve.useMutation()
  const reject = api.listings.reject.useMutation()
  const bulkApprove = api.listings.bulkApprove.useMutation()
  const bulkReject = api.listings.bulkReject.useMutation()
  const autoReject = api.listings.autoRejectRisky.useMutation()

  return (
    <PendingReportsAdminPage
      reportType="handheld"
      state={state}
      hardwareSorts={[{ field: 'device', label: 'Device' }]}
      getHardware={(report) => [{ label: 'Device', value: brandedName(report.device) }]}
      renderContext={(report) => <DeviceRatings deviceId={report.deviceId} />}
      queue={{
        reports: pendingQuery.data?.listings,
        pagination: pendingQuery.data?.pagination,
        query: pendingQuery,
      }}
      stats={statsQuery.data}
      riskCount={riskyQuery.data?.pagination.total}
      autoRejectPreview={{
        eligibleCount: previewQuery.data?.eligibleCount,
        reviewRiskQueueCount: previewQuery.data?.reviewRiskQueueCount,
        isPending: previewQuery.isPending,
        isError: previewQuery.isError,
      }}
      approve={(reportId) => approve.mutateAsync({ reportId })}
      reject={(reportId, notes) => reject.mutateAsync({ reportId, notes })}
      bulkApprove={(reportIds) => bulkApprove.mutateAsync({ reportIds })}
      bulkReject={(reportIds, notes) => bulkReject.mutateAsync({ reportIds, notes })}
      autoReject={() => autoReject.mutateAsync()}
      isDeciding={approve.isPending || reject.isPending}
      isAutoRejecting={autoReject.isPending}
      refresh={() =>
        Promise.all([
          utils.listings.getPending.invalidate(),
          utils.listings.getProcessed.invalidate(),
          utils.listings.get.invalidate(),
          utils.listings.stats.invalidate(),
          utils.listings.autoRejectRiskyPreview.invalidate(),
          utils.games.stats.invalidate(),
        ])
      }
    />
  )
}
