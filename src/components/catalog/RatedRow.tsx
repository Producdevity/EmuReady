import Link from 'next/link'
import { type ReactNode } from 'react'
import { ReportDots } from '@/components/ui/ReportDots'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { cn } from '@/lib/utils'
import { GoodShare } from './GoodShare'

interface Props {
  /** Follows the row when the list changes. */
  itemId: string
  href: string
  place?: number
  leading?: ReactNode
  title: ReactNode
  detail?: ReactNode
  ratings: RatingCounts
  /** The entry that the page is about. */
  isCurrent?: boolean
  className?: string
}

/** A row that compares how the reports of an emulator, a device or a chip are rated. */
export function RatedRow(props: Props) {
  return (
    <li data-item={props.itemId} className={props.className}>
      <Link
        href={props.href}
        aria-current={props.isCurrent ? 'page' : undefined}
        className={cn(
          'flex min-h-16.5 items-center gap-3.5 px-4 py-2.5 transition-colors max-[22rem]:gap-2.5 max-[22rem]:px-3 desk:px-5',
          props.isCurrent ? 'bg-accent/10 text-accent' : 'hover:bg-accent/5',
        )}
      >
        {props.place !== undefined && (
          <span className="w-4.5 shrink-0 text-center font-semibold text-soft tabular-nums max-sm:hidden">
            {props.place}
          </span>
        )}
        {props.leading}
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1.5 large-text:grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8.75rem_6rem] xl:grid-cols-[minmax(0,1fr)_11rem_6rem]">
          <span className="min-w-0">
            <span className="block font-semibold wrap-anywhere">{props.title}</span>
            {props.detail && <span className="block text-sm text-soft">{props.detail}</span>}
          </span>
          <GoodShare
            ratings={props.ratings}
            className="text-ink sm:order-last large-text:text-left"
          />
          <span className="max-sm:col-span-full">
            <ReportDots counts={props.ratings} holes={16} />
          </span>
        </span>
      </Link>
    </li>
  )
}
