import Link from 'next/link'
import { goodPercentage, reportCountOf } from '@/components/catalog/good-share'
import { GoodShare } from '@/components/catalog/GoodShare'
import { Skeleton } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { ReportDots } from '@/components/ui/ReportDots'
import { type MyDevice } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { getShortSystemName } from '@/utils/systems-label'

const SYSTEMS_SHOWN = 4

interface Props {
  device: MyDevice
}

export function MyDeviceCard(props: Props) {
  const { data } = api.hardwareResults.device.useQuery({ device: props.device.id })
  const hasReports = data && reportCountOf(data.own.ratings) > 0

  return (
    <Link
      href={`/devices/${data?.address ?? props.device.id}`}
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'grid grid-cols-1 min-h-22 items-center gap-x-8 gap-y-3 rounded-card px-4.5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] desk:px-6 xl:grid-cols-[minmax(0,1fr)_auto_12.5rem_6rem]',
      )}
    >
      <span className="min-w-0">
        <span className="block text-xl leading-7 font-semibold wrap-anywhere">
          {props.device.name}
        </span>
        <span className="block min-h-5 text-sm text-soft">
          {data && (data.chip?.name ?? 'Chip not known')}
        </span>
      </span>
      {!data ? (
        <Skeleton className="h-26 rounded-control sm:h-11 sm:w-60 xl:col-span-3 xl:w-auto" />
      ) : hasReports ? (
        <>
          <span className="flex justify-between gap-x-3 xl:gap-x-6.5 max-sm:order-last sm:max-xl:hidden">
            {data.own.systems.slice(0, SYSTEMS_SHOWN).map((system) => (
              <span key={system.id} className="min-w-0 leading-5 tabular-nums">
                <span className="block truncate text-sm text-soft">
                  {getShortSystemName(system.name)}
                </span>
                <span className="font-semibold whitespace-nowrap">
                  {goodPercentage(system.ratings)}
                </span>
                <span className="sr-only"> Great or better, </span>
              </span>
            ))}
          </span>
          <span className="sm:max-xl:hidden">
            <ReportDots counts={data.own.ratings} holes={16} />
          </span>
          <GoodShare ratings={data.own.ratings} className="max-sm:text-left" />
        </>
      ) : (
        <span className="text-soft xl:col-span-3">No reports</span>
      )}
    </Link>
  )
}
