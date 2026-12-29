'use client'

import { usePrefetchReportComments } from '@/features/reports/comments/client/useReportComments'
import { getPageLoadTime, useFirstPage } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'
import { type FirstHandheldReportPage } from '@/types/first-pages'
import { HandheldReport } from './HandheldReport'
import { type ReportPreview } from './report-preview'
import { ReportDetailLoader } from './ReportDetailLoader'

interface Props {
  reportId: string
  preview?: ReportPreview
  firstPage: Promise<FirstHandheldReportPage | null>
}

export function HandheldReportDetails(props: Props) {
  const first = useFirstPage(props.firstPage).page
  const reportQuery = api.listings.byId.useQuery(
    { id: props.reportId },
    { initialData: first?.report, initialDataUpdatedAt: getPageLoadTime },
  )
  usePrefetchReportComments('handheld', props.reportId)

  return (
    <ReportDetailLoader
      reportType="handheld"
      reportId={props.reportId}
      preview={props.preview}
      query={reportQuery}
    >
      {(report) => <HandheldReport report={report} sentRatings={first?.ratings} />}
    </ReportDetailLoader>
  )
}
