'use client'

import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import {
  type ReviewDecision,
  ReviewReportDialog,
  useReportReview,
} from '@/components/compatibility/review'
import { Button, DialogPresence } from '@/components/ui'
import { ApprovalStatus } from '@orm'
import { type ReportPart } from './report'

interface Props extends ReportPart {
  canReview: boolean
  onChanged: () => void
}

export function PendingReportNotice(props: Props) {
  const { reportType, report } = props
  const [decision, setDecision] = useState<ReviewDecision | null>(null)
  const review = useReportReview({ reportType, reportId: report.id })

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-card bg-card-face p-3.5 pl-5 shadow-raised">
      <output className="flex min-w-0 flex-1 items-center gap-3 max-desk:basis-full">
        <CalendarClock aria-hidden className="size-5 shrink-0 text-warning" />
        {props.canReview
          ? 'This report is waiting for review.'
          : 'Only you and moderators can see this report until it is approved.'}
      </output>
      {props.canReview && (
        <>
          <Button
            variant="danger"
            size="sm"
            className="max-desk:flex-1"
            onClick={() => setDecision(ApprovalStatus.REJECTED)}
          >
            Reject
          </Button>
          <Button
            size="sm"
            className="max-desk:flex-1"
            onClick={() => setDecision(ApprovalStatus.APPROVED)}
          >
            Approve
          </Button>
        </>
      )}
      <DialogPresence>
        {decision && (
          <ReviewReportDialog
            reportType={reportType}
            report={report}
            decision={decision}
            isSubmitting={review.isDeciding}
            onClose={() => setDecision(null)}
            onSubmit={async (notes) => {
              if (!(await review.decide(decision, notes))) return
              setDecision(null)
              props.onChanged()
            }}
          />
        )}
      </DialogPresence>
    </div>
  )
}
