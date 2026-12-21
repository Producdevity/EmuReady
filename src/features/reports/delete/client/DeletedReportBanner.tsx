'use client'

import { RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import { type ListingType } from '@/schemas/common'
import { DeletionSummary } from './DeletionSummary'
import { useEraseReport } from './useEraseReport'
import { useReportDeletion } from './useReportDeletion'

interface Props {
  reportType: ListingType
  reportId: string
  deletion: ReportDeletion
  canErase: boolean
  onErased: () => void
}

export function DeletedReportBanner(props: Props) {
  const deletion = useReportDeletion(props.reportType)
  const eraseReport = useEraseReport(deletion.erase)
  const isBusy = deletion.isRestoring || deletion.isErasing

  async function handleErase() {
    if (await eraseReport(props.reportId)) props.onErased()
  }

  return (
    <section
      aria-label="Deleted report"
      className="mb-6 flex flex-col gap-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900 sm:flex-row sm:items-start sm:justify-between dark:border-red-900 dark:bg-red-950/40 dark:text-red-100"
    >
      <div>
        <h2 className="mb-1 font-semibold">This report is deleted. Only staff can see it.</h2>
        <DeletionSummary deletion={props.deletion} />
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          size="sm"
          icon={RotateCcw}
          onClick={() => void deletion.restore(props.reportId)}
          isLoading={deletion.isRestoring}
          disabled={isBusy}
        >
          Restore
        </Button>
        {props.canErase && (
          <Button
            size="sm"
            variant="destructive"
            icon={Trash2}
            onClick={() => void handleErase()}
            isLoading={deletion.isErasing}
            disabled={isBusy}
          >
            Erase
          </Button>
        )}
      </div>
    </section>
  )
}
