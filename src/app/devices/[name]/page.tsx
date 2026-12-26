import { type Metadata } from 'next'
import { Suspense } from 'react'
import { decodeText } from '@/features/reports/shared/address-params'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getDeviceForSEO } from '@/server/db/seo-queries'
import { DevicePageContent } from './components/DevicePageContent'
import { DeviceSkeleton } from './components/DeviceSkeleton'
import { getDeviceDescription } from './device-description'

interface Props {
  params: Promise<{ name: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { name } = await props.params
  const device = await getDeviceForSEO(decodeText(name))
  if (!device) return { title: 'Device not found', robots: { index: false } }

  return generatePageMetadata(
    device.name,
    getDeviceDescription(device),
    `/devices/${device.address}`,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeviceSkeleton />}>
      <DevicePageContent params={props.params} />
    </Suspense>
  )
}
