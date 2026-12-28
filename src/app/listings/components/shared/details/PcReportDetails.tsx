'use client'

import { Cpu, Globe2, HardDrive, Hash, Monitor } from 'lucide-react'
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
          hardwareTitle="PC Specifications"
          hardware={[
            {
              id: 'cpu',
              icon: <Cpu className="h-5 w-5" />,
              label: 'CPU',
              value: brandedName(report.cpu),
            },
            {
              id: 'gpu',
              icon: <Monitor className="h-5 w-5" />,
              label: 'GPU',
              value: graphicsLabel(report.gpu),
            },
            {
              id: 'memory',
              icon: <HardDrive className="h-5 w-5" />,
              label: 'Memory',
              value: `${report.memorySize}GB RAM`,
            },
            {
              id: 'os',
              icon: <Globe2 className="h-5 w-5" />,
              label: 'OS',
              value: PC_OS_LABELS[report.os],
            },
            {
              id: 'os-version',
              icon: <Hash className="h-5 w-5" />,
              label: 'OS Version',
              value: report.osVersion.trim() || '—',
            },
          ]}
        />
      )}
    </ReportDetailLoader>
  )
}
