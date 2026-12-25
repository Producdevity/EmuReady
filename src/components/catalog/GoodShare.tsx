import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { goodPercentage, reportCountOf } from './good-share'

interface Props {
  ratings: RatingCounts
  className?: string
}

/** "64%" over "140 reports" at the end of a row. */
export function GoodShare(props: Props) {
  return (
    <span className={cn('block text-right leading-5 tabular-nums', props.className)}>
      <span className="font-semibold">{goodPercentage(props.ratings)}</span>
      <span className="sr-only"> Great or better, </span>
      <span className="ml-2 text-sm whitespace-nowrap text-soft sm:ml-0 sm:block">
        {formatCountLabel('report', reportCountOf(props.ratings))}
      </span>
    </span>
  )
}
