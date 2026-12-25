import { type ReactNode } from 'react'
import { Checkbox } from '@/components/ui'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'
import { cn } from '@/lib/utils'
import { type ShownRatings } from '@/utils/shown-ratings'
import { optionGridClassName, pictureOptionGridClassName } from './panel-classes'
import { RatingDots } from './RatingDots'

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

  return (
    <li className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-4 not-first:before:left-12.5 not-first:before:h-px not-first:before:bg-line">
      <label
        className={cn(
          props.picture ? pictureOptionGridClassName : optionGridClassName,
          'min-h-14.5 cursor-pointer content-center py-2 hover:bg-accent/5 max-desk:min-h-16',
        )}
      >
        <Checkbox checked={props.isSelected} onChange={props.onToggle} className="row-span-2" />
        {props.picture && <span className="row-span-2">{props.picture}</span>}
        <span
          className={cn(
            'col-span-2 text-[0.9375rem] leading-5 font-medium wrap-anywhere',
            props.isSelected ? 'text-accent' : count === 0 && 'text-soft',
          )}
        >
          {props.name}
        </span>
        <span
          className={cn(
            'text-right text-[0.9375rem] font-semibold tabular-nums',
            count === 0 && 'text-soft',
          )}
        >
          {count.toLocaleString('en')}
          <span className="sr-only">{count === 1 ? ' report' : ' reports'}</span>
        </span>
        {props.detail && (
          <span className="truncate text-[0.8125rem] leading-5 text-soft">{props.detail}</span>
        )}
        <span className={props.detail ? 'col-span-2' : 'col-span-3 mt-1'}>
          <RatingDots ratings={props.ratings} shownRatings={props.shownRatings} />
        </span>
      </label>
      {props.action}
    </li>
  )
}
