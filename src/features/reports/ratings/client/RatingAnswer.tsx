import { Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type useReportRatings } from './useReportRatings'

interface Props {
  ratings: ReturnType<typeof useReportRatings>
  emptyText: string
  className?: string
}

export function RatingAnswer(props: Props) {
  const { total, good, isError } = props.ratings

  if (isError) {
    return <p className={cn('text-soft', props.className)}>The ratings could not be loaded.</p>
  }
  if (total === undefined || good === undefined) {
    return <Skeleton className={cn('h-14 max-w-sm', props.className)} />
  }
  if (total === 0) return <p className={cn('text-soft', props.className)}>{props.emptyText}</p>

  return (
    <p className={cn('text-lg text-pretty tabular-nums', props.className)}>
      <strong className="mr-2 text-verdict">{good.toLocaleString('en')}</strong>
      {`of ${total.toLocaleString('en')} ${total === 1 ? 'report says' : 'reports say'} Great or better`}
    </p>
  )
}
