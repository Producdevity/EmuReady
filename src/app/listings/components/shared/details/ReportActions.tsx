'use client'

import { Link2, Pencil } from 'lucide-react'
import Link from 'next/link'
import { Button, CopyButton } from '@/components/ui'
import { editReportHref, reportHref } from '@/data/report-kinds'
import { SaveReportButton } from '@/features/bookmarks/client/components/SaveReportButton'
import { useReportEditAccess } from '@/features/reports/edit/client/useReportEditAccess'
import { formatCountLabel } from '@/utils/text'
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
  const access = useReportEditAccess(reportType, report.id)
  const remainingMinutes = access?.canEdit ? access.remainingMinutes : null

  return (
    <div>
      <div className="flex flex-wrap gap-2.5 max-desk:*:flex-auto">
        {!isDeleted && (
          <>
            {access?.canEdit && (
              <Button asChild variant="secondary" size="sm" icon={Pencil}>
                <Link href={editReportHref(reportType, report.id)} aria-label="Edit report">
                  Edit
                </Link>
              </Button>
            )}
            <SaveReportButton reportType={reportType} reportId={report.id} />
            <CopyButton
              label="Copy link"
              doneLabel="Link copied"
              icon={Link2}
              getText={() =>
                new URL(reportHref(reportType, report.id), window.location.origin).href
              }
            />
          </>
        )}
        <ReportMenu
          reportType={reportType}
          report={report}
          viewer={viewer}
          onChanged={props.onChanged}
          onFlagged={props.onFlagged}
          onDeleted={props.onDeleted}
        />
      </div>
      {remainingMinutes !== null && !isDeleted && (
        <p className="mt-3 text-[0.9375rem] text-soft">
          {remainingMinutes < 1
            ? 'You can edit this report for less than a minute.'
            : `You can edit this report for ${formatCountLabel('more minute', remainingMinutes)}.`}
        </p>
      )}
    </div>
  )
}
