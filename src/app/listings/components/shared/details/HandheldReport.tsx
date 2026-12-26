'use client'

import Link from 'next/link'
import { RetroCatalogButton } from '@/components/retrocatalog'
import { type RouterOutput } from '@/types/trpc'
import { deviceHref } from '@/utils/catalog-address'
import { brandedName } from '@/utils/hardware-label'
import { ReportComparison } from './ReportComparison'
import { ReportDetails } from './ReportDetails'
import { useOwnDevice } from './useOwnDevice'

const OWN_HARDWARE_TEXTS = { device: 'My device', chip: 'Same chip as my device' } as const

interface Props {
  report: RouterOutput['listings']['byId']
  /** The ratings on this device that the server sent with the page. */
  sentRatings?: RouterOutput['reportRatings']['counts']
}

export function HandheldReport(props: Props) {
  const { report } = props
  const { device } = report
  const deviceName = brandedName(device)
  const own = useOwnDevice(device)

  return (
    <ReportDetails
      reportType="handheld"
      report={report}
      deviceName={deviceName}
      hardwareName={
        <Link href={deviceHref(device)} className="relative touch-area hover:text-accent">
          {deviceName}
        </Link>
      }
      hardwareDetail={
        <>
          {device.soc?.name}
          <RetroCatalogButton
            brandName={device.brand.name}
            modelName={device.modelName}
            variant="link"
            analyticsSource="listing_details"
          />
        </>
      }
      ownHardwareText={own.match && OWN_HARDWARE_TEXTS[own.match]}
      comparison={
        <ReportComparison
          gameId={report.gameId}
          deviceId={device.id}
          own={own}
          sentRatings={props.sentRatings}
        />
      }
    />
  )
}
