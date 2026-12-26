'use client'

import { Link2 } from 'lucide-react'
import dynamic from 'next/dynamic'
import { CopyButton } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { SaveReportButton } from '@/features/bookmarks/client/components/SaveReportButton'
import { EditReportLink } from '@/features/reports/edit/client/EditReportLink'
import { useReportEditAccess } from '@/features/reports/edit/client/useReportEditAccess'
import { formatCountLabel } from '@/utils/text'
import { type ReportPart, type Viewer } from './report'

const ReportMenu = dynamic(() => import('./ReportMenu').then((mod) => mod.ReportMenu))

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
    <div className="print:hidden">
      <div className="flex flex-wrap gap-2.5 max-desk:*:flex-auto max-sm:has-[>:nth-child(4)]:[&>:nth-child(-n+2)]:basis-2/5">
        {!isDeleted && (
          <>
            <EditReportLink reportType={reportType} reportId={report.id} />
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
        {viewer && (
          <ReportMenu
            reportType={reportType}
            report={report}
            viewer={viewer}
            onChanged={props.onChanged}
            onFlagged={props.onFlagged}
            onDeleted={props.onDeleted}
          />
        )}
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
