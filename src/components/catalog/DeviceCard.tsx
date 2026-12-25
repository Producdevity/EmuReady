import Link from 'next/link'
import { Badge } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { RatingDots } from '@/features/reports/browse/client/panels/RatingDots'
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
        'flex h-full min-h-33.5 flex-col gap-3 rounded-list px-4.5 py-4',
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
        <span className="mt-auto">
          <RatingDots ratings={ratings} shownRatings={[]} />
        </span>
      )}
      <span className="flex flex-wrap justify-between gap-x-3 text-[0.9375rem] leading-5 text-soft tabular-nums last:mt-0 nth-2:mt-auto">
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
