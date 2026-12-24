'use client'

import { DetailRow } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import { api } from '@/lib/api'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ReportDetailLoader } from './ReportDetailLoader'
import { ReportDetails } from './ReportDetails'

interface Props {
  reportId: string
}

export function PcReportDetails(props: Props) {
  const reportQuery = api.pcListings.byId.useQuery({ id: props.reportId })

  return (
    <ReportDetailLoader reportType="pc" reportId={props.reportId} query={reportQuery}>
      {(report) => (
        <ReportDetails
          reportType="pc"
          report={report}
          hardwareName={graphicsLabel(report.gpu)}
          hardware={
            <>
              <DetailRow label="Graphics card">{graphicsLabel(report.gpu)}</DetailRow>
              <DetailRow label="Processor">{brandedName(report.cpu)}</DetailRow>
              <DetailRow label="Memory">{report.memorySize} GB</DetailRow>
              <DetailRow label="Operating system">{PC_OS_LABELS[report.os]}</DetailRow>
              {report.osVersion.trim() && (
                <DetailRow label="OS version">{report.osVersion}</DetailRow>
              )}
            </>
          }
        />
      )}
    </ReportDetailLoader>
  )
}
