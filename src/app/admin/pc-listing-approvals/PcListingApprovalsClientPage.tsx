'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { useDecisionQueues } from '@/app/admin/components/queue'
import { POLLING_INTERVALS } from '@/data/constants'
import { PC_OS_LABELS } from '@/data/pc-os'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { api } from '@/lib/api'
import { SENT_WHEN_PAGE_CLOSES } from '@/lib/request-context'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { PcPartRatings } from './PcPartRatings'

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
  const decisions = useDecisionQueues().pc
  const server = utils.client.pcListings
  const autoReject = api.pcListings.autoRejectRisky.useMutation()

  return (
    <PendingReportsAdminPage
      reportType="pc"
      decisions={decisions}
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
      renderContext={(report) => <PcPartRatings cpuId={report.cpuId} gpuId={report.gpuId} />}
      queue={{
        reports: pendingQuery.data?.pcListings,
        pagination: pendingQuery.data?.pagination,
        query: pendingQuery,
      }}
      stats={statsQuery}
      risky={{
        count: riskyQuery.data?.pagination.total,
        dataUpdatedAt: riskyQuery.dataUpdatedAt,
      }}
      autoRejectPreview={{
        eligibleCount: previewQuery.data?.eligibleCount,
        reviewRiskQueueCount: previewQuery.data?.reviewRiskQueueCount,
        isPending: previewQuery.isPending,
        isError: previewQuery.isError,
      }}
      approve={(reportId) => server.approve.mutate({ reportId }, SENT_WHEN_PAGE_CLOSES)}
      reject={(reportId, notes) => server.reject.mutate({ reportId, notes }, SENT_WHEN_PAGE_CLOSES)}
      bulkApprove={(reportIds) => server.bulkApprove.mutate({ reportIds }, SENT_WHEN_PAGE_CLOSES)}
      bulkReject={(reportIds, notes) =>
        server.bulkReject.mutate({ reportIds, notes }, SENT_WHEN_PAGE_CLOSES)
      }
      getStatus={async (id) => (await server.byId.query({ id })).status}
      autoReject={() => autoReject.mutateAsync()}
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
