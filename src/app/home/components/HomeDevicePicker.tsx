import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { type RefObject, useId } from 'react'
import { Skeleton } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { REPORT_KINDS } from '@/data/report-kinds'
import { MyDevicesError } from '@/features/reports/browse/client/my-devices/MyDevicesError'
import { type MyDevice, type MyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'

const TILE_COUNT = 5
const tileClassName = cn(
  keySurfaceClassName,
  pressMotionClassName,
  'flex h-full min-h-20.5 w-full cursor-pointer rounded-list px-3.5 py-2.5 text-left sm:min-h-19',
)

interface Props {
  myDevices: MyDevices
  isDisabled: boolean
  moreRef: RefObject<HTMLButtonElement | null>
  onAdd: (device: MyDevice) => void
  onMore: () => void
}

export function HomeDevicePicker(props: Props) {
  const titleId = useId()
  const statisticsQuery = api.listings.statistics.useQuery()
  const devicesQuery = api.devices.trendingSummary.useQuery({
    limit: HOME_PAGE_LIMITS.TRENDING_DEVICES,
  })
  const devices = devicesQuery.data?.allTime.slice(0, TILE_COUNT)

  return (
    <section aria-labelledby={titleId} className="desk:col-span-full desk:row-start-2">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={titleId} className="font-semibold">
          Choose your device
        </h2>
        <Link
          href={REPORT_KINDS.pc.path}
          className="relative touch-area font-semibold text-accent hover:underline"
        >
          View PC Reports
        </Link>
      </div>
      {props.myDevices.loadError ? (
        <MyDevicesError myDevices={props.myDevices} />
      ) : (
        <ul className="grid grid-cols-2 large-text:grid-cols-1 gap-3 sm:grid-cols-3 desk:gap-4 xl:grid-cols-6">
          {devices?.map((entry) => {
            const name = `${entry.brandName} ${entry.modelName}`
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  disabled={props.isDisabled}
                  onClick={() => props.onAdd({ id: entry.id, name })}
                  className={cn(tileClassName, 'flex-col justify-center')}
                >
                  <span className="leading-5 font-semibold text-pretty wrap-anywhere">{name}</span>
                  <span className="mt-0.5 text-sm text-soft">{entry.socName}</span>
                </button>
              </li>
            )
          })}
          {devicesQuery.isPending &&
            Array.from({ length: TILE_COUNT }, (_, index) => (
              <Skeleton key={index} className="h-20.5 rounded-list sm:h-19" />
            ))}
          <li>
            <button
              ref={props.moreRef}
              type="button"
              aria-label="Choose another device"
              disabled={props.isDisabled}
              onClick={props.onMore}
              className={cn(tileClassName, 'items-center justify-between gap-2')}
            >
              <span className="min-w-0">
                <span className="block leading-5 font-semibold text-accent">Another device</span>
                <span className="mt-0.5 block min-h-5 text-sm text-soft tabular-nums">
                  {statisticsQuery.data && formatCountLabel('device', statisticsQuery.data.devices)}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4.5 shrink-0 text-soft" />
            </button>
          </li>
        </ul>
      )}
    </section>
  )
}
