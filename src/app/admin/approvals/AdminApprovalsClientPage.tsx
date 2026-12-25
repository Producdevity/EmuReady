'use client'

import {
  PendingReportsAdminPage,
  usePendingReportsState,
} from '@/app/admin/components/pending-reports'
import { useDecisionQueues } from '@/app/admin/components/queue'
import { POLLING_INTERVALS } from '@/data/constants'
import { api } from '@/lib/api'
import { SENT_WHEN_PAGE_CLOSES } from '@/lib/request-context'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { brandedName } from '@/utils/hardware-label'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ChipRatings } from './ChipRatings'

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
  const decisions = useDecisionQueues().handheld
  const server = utils.client.listings
  const autoReject = api.listings.autoRejectRisky.useMutation()

  return (
    <PendingReportsAdminPage
      reportType="handheld"
      decisions={decisions}
      state={state}
      hardwareSorts={[{ field: 'device', label: 'Device' }]}
      getHardware={(report) => [{ label: 'Device', value: brandedName(report.device) }]}
      renderContext={(report) => <ChipRatings device={report.device} />}
      queue={{
        reports: pendingQuery.data?.listings,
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
