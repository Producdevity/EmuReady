'use client'

import { Cpu, Gamepad2 } from 'lucide-react'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'
import { ReportDetailLoader } from './ReportDetailLoader'
import { ReportDetails } from './ReportDetails'

interface Props {
  reportId: string
}

export function HandheldReportDetails(props: Props) {
  const reportQuery = api.listings.byId.useQuery({ id: props.reportId })

  return (
    <ReportDetailLoader reportType="handheld" reportId={props.reportId} query={reportQuery}>
      {(report) => {
        const deviceName = brandedName(report.device)
        const device = {
          id: 'device',
          icon: <Gamepad2 className="h-5 w-5" />,
          label: 'Device',
          value: deviceName,
        }
        const soc = report.device.soc && {
          id: 'soc',
          icon: <Cpu className="h-5 w-5" />,
          label: 'SoC',
          value: report.device.soc.name,
        }
        return (
          <ReportDetails
            reportType="handheld"
            report={report}
            hardwareTitle="Handheld"
            hardware={soc ? [device, soc] : [device]}
            deviceName={deviceName}
          />
        )
      }}
    </ReportDetailLoader>
  )
}
