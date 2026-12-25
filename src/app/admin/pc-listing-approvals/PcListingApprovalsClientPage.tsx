'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { POLLING_INTERVALS } from '@/data/constants'
import { PC_OS_LABELS } from '@/data/pc-os'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { api } from '@/lib/api'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'

export default function PcListingApprovalsClientPage() {
  const state = usePendingReportsState(['cpu', 'gpu'])
  const utils = api.useUtils()
  const pendingQuery = api.pcListings.getPending.useQuery(state.queueInput, {
    placeholderData: (previous) => previous,
  })
  const riskyQuery = api.pcListings.getPending.useQuery({
    page: 1,
    limit: 1,
    riskFilter: REVIEW_RISK_FILTERS.RISKY,
  })
  const statsQuery = api.pcListings.stats.useQuery(undefined, {
    enabled: hasPermission(state.currentUser?.permissions, PERMISSIONS.VIEW_STATISTICS),
    refetchInterval: POLLING_INTERVALS.SHORT,
  })
  const previewQuery = api.pcListings.autoRejectRiskyPreview.useQuery(undefined, {
    enabled: state.canAutoReject && state.isRiskOnly,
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
      hardwareSorts={[
        { field: 'gpu', label: 'Graphics card' },
        { field: 'cpu', label: 'Processor' },
      ]}
      getHardware={(report) => [
        { label: 'Graphics card', value: graphicsLabel(report.gpu) },
        { label: 'Processor', value: brandedName(report.cpu) },
        {
          label: 'Memory and system',
          value: `${report.memorySize} GB, ${osName(PC_OS_LABELS[report.os], report.osVersion)}`,
        },
      ]}
      queue={{
        reports: pendingQuery.data?.pcListings,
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
          utils.pcListings.getPending.invalidate(),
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
