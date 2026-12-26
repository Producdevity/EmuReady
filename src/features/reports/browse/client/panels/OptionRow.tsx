import { type ReactNode } from 'react'
import { Checkbox, ReportDots } from '@/components/ui'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { cn } from '@/lib/utils'
import { type ShownRatings } from '@/utils/shown-ratings'

interface Props {
  name: string
  detail?: string | null
  picture?: ReactNode
  ratings: RatingCounts
  shownRatings: ShownRatings
  isSelected: boolean
  onToggle: () => void
  /** Stands under the option, outside its label. */
  action?: ReactNode
}

export function OptionRow(props: Props) {
  const count = countReports(props.ratings, props.shownRatings)
  const widestCount = countReports(props.ratings, []).toLocaleString('en')

  return (
    <li className="@container relative not-first:before:absolute not-first:before:top-0 not-first:before:right-4 not-first:before:left-12.5 not-first:before:h-px not-first:before:bg-line">
      <label
        className={cn(
          'grid cursor-pointer items-center gap-x-2.5 px-4 py-2.5 hover:bg-accent/5',
          props.picture
            ? 'grid-cols-[1.5rem_2rem_minmax(0,1fr)_auto]'
            : 'grid-cols-[1.5rem_minmax(0,1fr)_auto]',
          '@max-[14rem]:grid-cols-[1.5rem_minmax(0,1fr)]',
        )}
      >
        <Checkbox
          checked={props.isSelected}
          onChange={props.onToggle}
          className="row-span-2 @max-[14rem]:row-span-3"
        />
        {props.picture && <span className="row-span-2 @max-[14rem]:hidden">{props.picture}</span>}
        <span className="min-w-0">
          <span
            className={cn(
              'block text-[0.9375rem] leading-5 font-medium wrap-anywhere',
              props.isSelected ? 'text-accent' : count === 0 && 'text-soft',
            )}
          >
            {props.name}
          </span>
          {props.detail && (
            <span className="block truncate text-[0.8125rem] leading-4.5 text-soft">
              {props.detail}
            </span>
          )}
        </span>
        <span
          className={cn(
            'text-right text-[0.9375rem] font-semibold tabular-nums @max-[14rem]:text-left',
            count === 0 && 'text-soft',
          )}
          style={{ minWidth: `${widestCount.length}ch` }}
        >
          {count.toLocaleString('en')}
          <span className="sr-only">{count === 1 ? ' report' : ' reports'}</span>
        </span>
        <span className="col-span-2 mt-1.5 @max-[14rem]:col-span-1">
          <ReportDots counts={props.ratings} holes={20} shownRatings={props.shownRatings} />
        </span>
      </label>
      {props.action}
    </li>
  )
}
