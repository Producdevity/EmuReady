import { Plus } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { CatalogHero } from '@/components/catalog/CatalogHero'
import { ChipFacts } from '@/components/catalog/ChipFacts'
import { RetroCatalogButton } from '@/components/retrocatalog'
import { Button, Skeleton } from '@/components/ui'
import { type DeviceRecord } from '@/server/db/seo-queries'
import { OwnDeviceButton } from './OwnDeviceButton'

interface Props {
  device: DeviceRecord
  /** Undefined until it is known. */
  hasOwnReports: boolean | undefined
  hasChipReports: boolean
  /** How games run on the device. */
  children: ReactNode
}

export function DeviceHero(props: Props) {
  const { device, hasOwnReports } = props
  const { chip } = device

  return (
    <CatalogHero
      breadcrumbs={[
        { label: 'Devices', href: '/devices' },
        { label: device.brand.name, href: `/devices?brand=${device.brand.address}` },
      ]}
      title={<h1 className="text-title wrap-anywhere desk:text-hero">{device.name}</h1>}
      aside={props.children}
    >
      <div className="mt-2 flex flex-wrap items-center gap-x-4 text-lg text-soft">
        {chip ? (
          <Link
            href={`/devices?chip=${chip.address}`}
            className="relative touch-area font-medium text-accent hover:underline"
          >
            {chip.name}
          </Link>
        ) : (
          'Chip not known'
        )}
        <RetroCatalogButton
          brandName={device.brand.name}
          modelName={device.modelName}
          analyticsSource="device_view_modal"
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-3 max-sm:*:flex-auto">
        <OwnDeviceButton device={{ id: device.id, name: device.name }} />
        {hasOwnReports === undefined ? (
          <Skeleton className="h-11.5 w-32 rounded-control" />
        ) : hasOwnReports ? (
          <Button asChild variant="secondary">
            <Link href={`/listings?deviceIds=${device.id}`}>View reports</Link>
          </Button>
        ) : (
          chip !== null &&
          props.hasChipReports && (
            <Button asChild variant="secondary">
              <Link href={`/listings?socIds=${chip.id}`}>Reports for the same chip</Link>
            </Button>
          )
        )}
        <Button asChild variant="secondary" icon={Plus}>
          <Link href="/listings/new">Add report</Link>
        </Button>
      </div>
      {chip && (
        <ChipFacts
          chip={chip}
          deviceCount={chip.deviceCount}
          className="mt-6 flex flex-wrap gap-x-7 gap-y-3"
        />
      )}
    </CatalogHero>
  )
}
