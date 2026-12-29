import { notFound, permanentRedirect } from 'next/navigation'
import { getDeviceDescription } from '@/app/devices/[name]/device-description'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { SavedListCheck } from '@/features/reports/browse/client/first-page/SavedListCheck'
import { decodeText } from '@/features/reports/shared/address-params'
import { breadcrumbData, devicePageData } from '@/lib/seo/structured-data'
import { getFirstDevice } from '@/server/api/first-pages'
import { getDeviceForSEO } from '@/server/db/seo-queries'
import { DevicePage } from './DevicePage'

interface Props {
  params: Promise<{ name: string }>
}

export async function DevicePageContent(props: Props) {
  const requested = decodeText((await props.params).name)
  const device = await getDeviceForSEO(requested)
  if (!device) notFound()

  const path = `/devices/${device.address}`
  if (requested !== device.address) permanentRedirect(path)

  const pageData = devicePageData({
    path,
    description: getDeviceDescription(device),
    name: device.name,
  })
  const breadcrumbs = breadcrumbData([
    { name: 'Devices', path: '/devices' },
    { name: device.brand.name, path: `/devices?brand=${device.brand.address}` },
    { name: device.name, path },
  ])

  return (
    <PageWithMetadata structuredData={[pageData, breadcrumbs]}>
      <SavedListCheck />
      <DevicePage device={device} firstPage={getFirstDevice(device.id)} />
    </PageWithMetadata>
  )
}
