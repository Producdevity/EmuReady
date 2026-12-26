'use client'

import { PC_OS_LABELS } from '@/data/pc-os'
import { usePrefetchReportComments } from '@/features/reports/comments/client/useReportComments'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { getPageLoadTime, useFirstPage } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'
import { type FirstPcReportPage } from '@/types/first-pages'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type ReportPreview } from './report-preview'
import { ReportDetailLoader } from './ReportDetailLoader'
import { ReportDetails } from './ReportDetails'

interface Props {
  reportId: string
  preview?: ReportPreview
  firstPage: Promise<FirstPcReportPage | null>
}

export function PcReportDetails(props: Props) {
  const first = useFirstPage(props.firstPage).page
  const reportQuery = api.pcListings.byId.useQuery(
    { id: props.reportId },
    { initialData: first?.report, initialDataUpdatedAt: getPageLoadTime },
  )
  usePrefetchReportComments('pc', props.reportId)

  return (
    <ReportDetailLoader
      reportType="pc"
      reportId={props.reportId}
      preview={props.preview}
      query={reportQuery}
    >
      {(report) => (
        <ReportDetails
          reportType="pc"
          report={report}
          hardwareName={graphicsLabel(report.gpu)}
          hardwareDetail={[
            brandedName(report.cpu),
            `${report.memorySize} GB memory`,
            osName(PC_OS_LABELS[report.os], report.osVersion),
          ].join(', ')}
        />
      )}
    </ReportDetailLoader>
  )
}
