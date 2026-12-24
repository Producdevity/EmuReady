import { Checkbox } from '@/components/ui'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'
import { cn } from '@/lib/utils'
import { optionGridClassName } from './panel-classes'
import { RatingDots } from './RatingDots'

interface Props {
  name: string
  detail?: string | null
  ratings: RatingCounts
  minRating: number
  isSelected: boolean
  onToggle: () => void
}

export function OptionRow(props: Props) {
  const count = countReports(props.ratings, props.minRating)

  return (
    <li className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-4 not-first:before:left-13 not-first:before:h-px not-first:before:bg-line desk:not-first:before:right-5 desk:not-first:before:left-14">
      <label
        className={cn(
          optionGridClassName,
          'min-h-13 cursor-pointer py-2 hover:bg-accent/5 max-desk:min-h-16',
        )}
      >
        <Checkbox
          checked={props.isSelected}
          onChange={props.onToggle}
          className="max-desk:row-span-2"
        />
        <span className="min-w-0">
          <span
            className={cn(
              'block text-[0.9375rem] leading-5 font-medium wrap-anywhere',
              props.isSelected && 'font-semibold text-accent',
            )}
          >
            {props.name}
          </span>
          {props.detail && (
            <span className="block text-[0.8125rem] leading-4.5 text-soft">{props.detail}</span>
          )}
        </span>
        <span className="text-right text-[0.9375rem] font-semibold tabular-nums desk:order-last">
          {count.toLocaleString('en')}
          <span className="sr-only">{count === 1 ? ' report' : ' reports'}</span>
        </span>
        <span className="max-desk:col-span-2 max-desk:col-start-2">
          <RatingDots ratings={props.ratings} minRating={props.minRating} />
        </span>
      </label>
    </li>
  )
}
