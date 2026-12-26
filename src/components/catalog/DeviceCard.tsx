import Link from 'next/link'
import { Badge } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { ReportDots } from '@/components/ui/ReportDots'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'
import { goodPercentage, reportCountOf } from './good-share'

interface Props {
  device: RouterOutput['hardwareResults']['devices']['devices'][number]
  isOwn?: boolean
}

export function DeviceCard(props: Props) {
  const { name, address, chip, ratings } = props.device
  const reportCount = reportCountOf(ratings)

  return (
    <Link
      href={`/devices/${address}`}
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'grid h-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2.5 rounded-list px-4.5 py-4 large-text:grid-cols-1 sm:flex sm:min-h-33.5 sm:flex-col sm:gap-3',
      )}
    >
      <span>
        <span className="block font-semibold wrap-anywhere">
          {name}
          {props.isOwn && (
            <Badge variant="primary" size="sm" className="ml-2">
              My device
            </Badge>
          )}
        </span>
        <span className="block text-sm text-soft">{chip?.name ?? 'Chip not known'}</span>
      </span>
      {reportCount > 0 && (
        <span className="mt-auto max-sm:order-last max-sm:col-span-full">
          <ReportDots counts={ratings} holes={16} />
        </span>
      )}
      <span className="flex justify-between gap-x-3 text-[0.9375rem] leading-5 text-soft tabular-nums max-sm:flex-col max-sm:justify-start max-sm:text-right max-sm:text-sm max-sm:leading-5 sm:flex-wrap sm:last:mt-0 sm:nth-2:mt-auto large-text:text-left">
        {reportCount > 0 ? (
          <>
            <span className="text-ink">
              <strong className="font-semibold">{goodPercentage(ratings)}</strong>
              {' Great or better'}
            </span>
            <span className="sr-only">, </span>
            <span>{formatCountLabel('report', reportCount)}</span>
          </>
        ) : (
          <>
            <span>No reports</span>
            {chip !== null && chip.reportCount > 0 && (
              <>
                <span className="sr-only">, </span>
                <span>{`${chip.reportCount.toLocaleString('en')} with this chip`}</span>
              </>
            )}
          </>
        )}
      </span>
    </Link>
  )
}
