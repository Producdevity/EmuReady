import {
  ProcessedReportsAdminPage,
  useProcessedReportsTable,
} from '@/app/admin/components/processed-reports'
import { HANDHELD_COLUMNS } from '@/app/admin/components/report-hardware-columns'
import storageKeys from '@/data/storageKeys'
import { ProcessedHandheldReportSortField } from '@/features/reports/approval/shared/report-review-query.schemas'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'

export function HandheldProcessedReports() {
  const { table, status, input } = useProcessedReportsTable(
    ProcessedHandheldReportSortField.options,
    'processedAt',
  )
  const utils = api.useUtils()
  const reportsQuery = api.listings.getProcessed.useQuery(input, {
    placeholderData: (previous) => previous,
  })
  const statsQuery = api.listings.stats.useQuery()
  const overrideStatus = api.listings.overrideStatus.useMutation()
  const resetToPending = api.listings.resetToPending.useMutation()

  return (
    <ProcessedReportsAdminPage
      reportType="handheld"
      table={table}
      status={status}
      storageKey={storageKeys.columnVisibility.adminProcessedListings}
      hardwareColumns={HANDHELD_COLUMNS}
      getHardwareName={(report) => brandedName(report.device)}
      reports={reportsQuery.data?.listings}
      pagination={reportsQuery.data?.pagination}
      query={reportsQuery}
      stats={statsQuery.data}
      changeStatus={(reportId, newStatus, overrideNotes) =>
        overrideStatus.mutateAsync({ reportId, newStatus, overrideNotes })
      }
      resetToPending={(reportId) => resetToPending.mutateAsync({ reportId })}
      isSaving={overrideStatus.isPending || resetToPending.isPending}
      refresh={() =>
        Promise.all([
          utils.listings.getProcessed.invalidate(),
          utils.listings.getPending.invalidate(),
          utils.listings.get.invalidate(),
          utils.listings.stats.invalidate(),
        ])
      }
    />
  )
}
