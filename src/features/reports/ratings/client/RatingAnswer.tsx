import { ReportFacts } from '@/components/listings/ReportFacts'
import { Skeleton } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type useReportRatings } from './useReportRatings'

interface Props {
  ratings: ReturnType<typeof useReportRatings>
  emptyText: string
  className?: string
}

/** The rating that most reports give, in one line that keeps its place in every state. */
export function RatingAnswer(props: Props) {
  return (
    <div className={cn('@container/facts', props.className)}>
      <div className="min-h-6 leading-6 text-soft @max-[22.5rem]/facts:text-sm @max-[22.5rem]/facts:leading-6">
        {renderAnswer(props)}
      </div>
    </div>
  )
}

function renderAnswer({ ratings, emptyText }: Props) {
  const { summary } = ratings
  if (ratings.isError) return 'The ratings could not be loaded.'
  if (!summary) return <Skeleton className="h-5 max-w-72 translate-y-0.5" />
  if (!summary.verdict) return emptyText

  const { verdict } = summary
  return (
    <>
      <strong className={cn('font-semibold', getRatingColors(verdict.rank).text)}>
        {verdict.label}
      </strong>
      {', '}
      <ReportFacts count={verdict.count} total={summary.total} newestAt={summary.newestAt} />
    </>
  )
}
