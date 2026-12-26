import { GoodReports } from '@/components/listings/GoodReports'
import { Skeleton } from '@/components/ui'
import { WORST_GOOD_RANK } from '@/features/reports/shared/good-ratings'
import { cn } from '@/lib/utils'
import { type useReportRatings } from './useReportRatings'

interface Props {
  ratings: ReturnType<typeof useReportRatings>
  emptyText: string
  className?: string
}

/** How many of the reports are good, with room for two lines on a phone in every state. */
export function RatingAnswer(props: Props) {
  return (
    <div className={cn('min-h-14 text-lg desk:min-h-7', props.className)}>
      {renderAnswer(props)}
    </div>
  )
}

function renderAnswer({ ratings, emptyText }: Props) {
  const { counts, total } = ratings
  if (ratings.isError) return 'The ratings could not be loaded.'
  if (!counts || total === undefined) return <Skeleton className="h-5 max-w-72 translate-y-1" />
  if (total === 0) return <span className="text-soft">{emptyText}</span>

  const good = counts
    .filter((rating) => rating.rank <= WORST_GOOD_RANK)
    .reduce((sum, rating) => sum + rating.count, 0)
  return <GoodReports good={good} total={total} />
}
