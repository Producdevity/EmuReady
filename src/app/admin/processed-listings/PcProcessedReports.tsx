import {
  ProcessedReportsAdminPage,
  useProcessedReportsTable,
} from '@/app/admin/components/processed-reports'
import { PC_COLUMNS } from '@/app/admin/components/report-hardware-columns'
import storageKeys from '@/data/storageKeys'
import { ProcessedPcReportSortField } from '@/features/reports/approval/shared/report-review-query.schemas'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { api } from '@/lib/api'
import { graphicsLabel } from '@/utils/hardware-label'

export function PcProcessedReports() {
  const { table, status, input } = useProcessedReportsTable(
    ProcessedPcReportSortField.options,
    'processedAt',
  )
  const refreshLists = useRefreshReportLists()
  const reportsQuery = api.pcListings.getProcessed.useQuery(input, {
    placeholderData: (previous) => previous,
  })
  const statsQuery = api.pcListings.stats.useQuery()
  const overrideStatus = api.pcListings.overrideStatus.useMutation()
  const resetToPending = api.pcListings.resetToPending.useMutation()

  return (
    <ProcessedReportsAdminPage
      reportType="pc"
      table={table}
      status={status}
      storageKey={storageKeys.columnVisibility.adminPcProcessedListings}
      hardwareColumns={PC_COLUMNS}
      getHardwareName={(report) => graphicsLabel(report.gpu)}
      reports={reportsQuery.data?.pcListings}
      pagination={reportsQuery.data?.pagination}
      query={reportsQuery}
      stats={statsQuery.data}
      changeStatus={(reportId, newStatus, overrideNotes) =>
        overrideStatus.mutateAsync({ reportId, newStatus, overrideNotes })
      }
      resetToPending={(reportId) => resetToPending.mutateAsync({ reportId })}
      isSaving={overrideStatus.isPending || resetToPending.isPending}
      refresh={refreshLists}
    />
  )
}
