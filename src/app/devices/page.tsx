import { type Metadata } from 'next'
import { BrowsePage } from '@/features/reports/browse/client/first-page/BrowsePage'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getFirstDevices } from '@/server/api/first-pages'
import { DevicesSkeleton } from './components/DevicesSkeleton'
import { DevicesPage } from './DevicesPage'

export const metadata: Metadata = generatePageMetadata(
  'Devices',
  'Handhelds, phones and tablets by brand and chip, with how games run on them.',
  '/devices',
)

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function Page(props: Props) {
  return (
    <BrowsePage skeleton={<DevicesSkeleton />}>
      <DevicesPage firstPage={getFirstDevices(props.searchParams)} />
    </BrowsePage>
  )
}
