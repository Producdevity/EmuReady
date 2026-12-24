'use client'

import { Link2 } from 'lucide-react'
import { EditReportButton } from '@/app/listings/components/shared/edit/EditReportButton'
import { Button } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { SaveReportButton } from '@/features/bookmarks/client/components/SaveReportButton'
import { FlagReportButton } from '@/features/reports/flag/client/components/FlagReportButton'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { type ReportPart, type Viewer } from './report'
import { ReportMenu } from './ReportMenu'

interface Props extends ReportPart {
  viewer: Viewer | undefined
  onChanged: () => void
  onFlagged: () => void
  onDeleted: () => void
}

export function ReportActions(props: Props) {
  const { reportType, report, viewer } = props
  const isDeleted = report.deletion !== null

  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {!isDeleted && (
        <>
          <SaveReportButton reportType={reportType} reportId={report.id} />
          <Button
            variant="secondary"
            size="sm"
            icon={Link2}
            onClick={() =>
              copyToClipboard(
                new URL(reportHref(reportType, report.id), window.location.origin).href,
                'link',
              )
            }
          >
            Copy link
          </Button>
          <FlagReportButton
            reportType={reportType}
            reportId={report.id}
            authorId={report.authorId}
            currentUserId={viewer?.id}
            onSuccess={props.onFlagged}
          />
          <EditReportButton
            reportType={reportType}
            reportId={report.id}
            onSuccess={props.onChanged}
          />
        </>
      )}
      <ReportMenu
        reportType={reportType}
        report={report}
        viewer={viewer}
        onChanged={props.onChanged}
        onDeleted={props.onDeleted}
      />
    </div>
  )
}
