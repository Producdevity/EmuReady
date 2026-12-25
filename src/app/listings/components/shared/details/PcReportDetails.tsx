'use client'

import { PC_OS_LABELS } from '@/data/pc-os'
import { usePrefetchReportComments } from '@/features/reports/comments/client/useReportComments'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { api } from '@/lib/api'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type ReportPreview } from './report-preview'
import { ReportDetailLoader } from './ReportDetailLoader'
import { ReportDetails } from './ReportDetails'

interface Props {
  reportId: string
  preview?: ReportPreview
}

export function PcReportDetails(props: Props) {
  const reportQuery = api.pcListings.byId.useQuery({ id: props.reportId })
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
