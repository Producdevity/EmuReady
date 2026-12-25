import { Checkbox } from '@/components/ui'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'
import { cn } from '@/lib/utils'
import { type ShownRatings } from '@/utils/shown-ratings'
import { optionGridClassName } from './panel-classes'
import { RatingDots } from './RatingDots'

interface Props {
  name: string
  detail?: string | null
  ratings: RatingCounts
  shownRatings: ShownRatings
  isSelected: boolean
  onToggle: () => void
}

export function OptionRow(props: Props) {
  const count = countReports(props.ratings, props.shownRatings)

  return (
    <li className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-4 not-first:before:left-12.5 not-first:before:h-px not-first:before:bg-line">
      <label
        className={cn(
          optionGridClassName,
          'min-h-14.5 cursor-pointer content-center py-2 hover:bg-accent/5 max-desk:min-h-16',
        )}
      >
        <Checkbox checked={props.isSelected} onChange={props.onToggle} className="row-span-2" />
        <span
          className={cn(
            'col-span-2 text-[0.9375rem] leading-5 font-medium wrap-anywhere',
            props.isSelected && 'font-semibold text-accent',
          )}
        >
          {props.name}
        </span>
        <span className="text-right text-[0.9375rem] font-semibold tabular-nums">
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
    </li>
  )
}
