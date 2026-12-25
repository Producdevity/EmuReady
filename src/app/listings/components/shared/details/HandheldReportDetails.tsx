'use client'

import { usePrefetchReportComments } from '@/features/reports/comments/client/useReportComments'
import { api } from '@/lib/api'
import { HandheldReport } from './HandheldReport'
import { ReportDetailLoader } from './ReportDetailLoader'

interface Props {
  reportId: string
}

export function HandheldReportDetails(props: Props) {
  const reportQuery = api.listings.byId.useQuery({ id: props.reportId })
  usePrefetchReportComments('handheld', props.reportId)

  return (
    <ReportDetailLoader reportType="handheld" reportId={props.reportId} query={reportQuery}>
      {(report) => <HandheldReport report={report} />}
    </ReportDetailLoader>
  )
}
