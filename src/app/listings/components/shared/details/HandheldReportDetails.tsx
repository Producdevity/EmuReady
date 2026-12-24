'use client'

import Link from 'next/link'
import { RetroCatalogButton } from '@/components/retrocatalog'
import { DetailRow } from '@/components/ui'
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
        const device = report.device
        const deviceName = brandedName(device)

        return (
          <ReportDetails
            reportType="handheld"
            report={report}
            hardwareName={deviceName}
            deviceName={deviceName}
            hardware={
              <>
                <DetailRow label="Device">
                  <Link href={`/devices?deviceId=${device.id}`} className="hover:text-accent">
                    {deviceName}
                  </Link>
                  <RetroCatalogButton
                    brandName={device.brand.name}
                    modelName={device.modelName}
                    variant="link"
                    analyticsSource="listing_details"
                  />
                </DetailRow>
                {device.soc && <DetailRow label="Chip">{device.soc.name}</DetailRow>}
              </>
            }
          />
        )
      }}
    </ReportDetailLoader>
  )
}
