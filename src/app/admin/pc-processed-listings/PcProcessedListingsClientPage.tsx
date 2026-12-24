'use client'

import { useState } from 'react'
import {
  type ProcessedReportAccessors,
  ProcessedReportsAdminPage,
} from '@/app/admin/components/processed-reports'
import { type ReportHardwareColumn } from '@/app/admin/components/report-table.types'
import storageKeys from '@/data/storageKeys'
import { ProcessedPcReportSortField } from '@/features/reports/approval/shared/report-review-query.schemas'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ApprovalStatus, Prisma } from '@orm'

type ProcessedPcListing = RouterOutput['pcListings']['getProcessed']['pcListings'][number]

const PC_HARDWARE_COLUMNS: ReportHardwareColumn<ProcessedPcListing, ProcessedPcReportSortField>[] =
  [
    {
      key: 'cpu',
      label: 'CPU',
      sortField: 'cpu',
      defaultVisible: true,
      render: (listing) => brandedName(listing.cpu),
    },
    {
      key: 'gpu',
      label: 'GPU',
      sortField: 'gpu',
      defaultVisible: true,
      render: (listing) => graphicsLabel(listing.gpu),
    },
  ]

const PC_REPORT_ACCESSORS: ProcessedReportAccessors<ProcessedPcListing> = {
  getId: (listing) => listing.id,
  getGameTitle: (listing) => listing.game.title,
  getSystemName: (listing) => listing.game.system.name,
  getSystemKey: (listing) => listing.game.system.key,
  getEmulatorName: (listing) => listing.emulator.name,
  getEmulatorLogo: (listing) => listing.emulator.logo,
  getAuthor: (listing) => listing.author,
  getProcessedBy: (listing) => listing.processedByUser,
  getProcessedAt: (listing) => listing.processedAt,
  getProcessedNotes: (listing) => listing.processedNotes,
  getStatus: (listing) => listing.status,
  getEditHref: (listing) => `/admin/pc-listings/${listing.id}/edit`,
  getViewHref: (listing) => `/pc-listings/${listing.id}`,
}

function PcProcessedListingsClientPage() {
  const table = useAdminTable({
    sortFields: ProcessedPcReportSortField.options,
    defaultLimit: 20,
    defaultSortField: 'processedAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })

  const [filterStatus, setFilterStatus] = useState<ApprovalStatus | null>(null)
  const currentUserQuery = api.users.me.useQuery()
  const pcListingsStatsQuery = api.pcListings.stats.useQuery()
  const processedPcListingsQuery = api.pcListings.getProcessed.useQuery({
    page: table.page,
    limit: table.limit,
    filterStatus: filterStatus ?? null,
    search: table.debouncedSearch || null,
    sortField: table.sortField ?? null,
    sortDirection: table.sortDirection ?? null,
  })

  const utils = api.useUtils()
  const invalidateAdminPcListingViews = async () => {
    await Promise.all([
      utils.pcListings.getProcessed.invalidate(),
      utils.pcListings.getPending.invalidate(),
      utils.pcListings.get.invalidate(),
      utils.pcListings.stats.invalidate(),
    ])
  }

  const overrideMutation = api.pcListings.overrideStatus.useMutation({
    onSuccess: async () => {
      toast.success('PC report status updated.')
      await invalidateAdminPcListingViews()
    },
    onError: (err) => {
      logger.error('Failed to override PC report status:', err)
      toast.error(`Failed to override PC report status: ${getErrorMessage(err)}`)
    },
  })

  const resetToPendingMutation = api.pcListings.resetToPending.useMutation({
    onSuccess: async () => {
      toast.success('PC report returned to pending review.')
      await invalidateAdminPcListingViews()
    },
    onError: (err) => {
      logger.error('Failed to return PC report to pending review:', err)
      toast.error(`Failed to return PC report to pending review: ${getErrorMessage(err)}`)
    },
  })

  const processedPcListings = processedPcListingsQuery.data?.pcListings ?? []

  return (
    <ProcessedReportsAdminPage<ProcessedPcListing, ProcessedPcReportSortField>
      title="PC Processed Reports"
      description="Review approved and rejected PC compatibility reports. SUPER_ADMINs can override these decisions."
      reportLabel="PC Compatibility Report"
      loadingText="Loading processed PC reports..."
      errorMessage={
        processedPcListingsQuery.error
          ? `Error loading processed PC reports: ${processedPcListingsQuery.error.message}`
          : null
      }
      searchPlaceholder="Search by game, system, CPU, GPU, author, emulator, or notes..."
      storageKey={storageKeys.columnVisibility.adminPcProcessedListings}
      table={table}
      reports={processedPcListings}
      pagination={processedPcListingsQuery.data?.pagination}
      stats={pcListingsStatsQuery.data ?? {}}
      isStatsLoading={pcListingsStatsQuery.isPending}
      isReportsLoading={processedPcListingsQuery.isPending}
      currentUserPermissions={currentUserQuery.data?.permissions}
      currentUserRole={currentUserQuery.data?.role}
      filterStatus={filterStatus}
      hardwareColumns={PC_HARDWARE_COLUMNS}
      accessors={PC_REPORT_ACCESSORS}
      onFilterStatusChange={setFilterStatus}
      onRetry={() => {
        void processedPcListingsQuery.refetch()
      }}
      onOverrideStatus={async (request) => {
        if (request.newStatus === ApprovalStatus.PENDING) {
          await resetToPendingMutation.mutateAsync({
            reportId: request.report.id,
          } satisfies RouterInput['pcListings']['resetToPending'])
          return
        }

        await overrideMutation.mutateAsync({
          reportId: request.report.id,
          newStatus: request.newStatus,
          overrideNotes: request.overrideNotes,
        } satisfies RouterInput['pcListings']['overrideStatus'])
      }}
      isOverridePending={overrideMutation.isPending || resetToPendingMutation.isPending}
    />
  )
}

export default PcProcessedListingsClientPage
