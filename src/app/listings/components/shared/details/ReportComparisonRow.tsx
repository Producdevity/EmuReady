'use client'

import { ChevronRight } from 'lucide-react'
import { ReportFacts } from '@/components/listings/ReportFacts'
import { ListRow, RatingRail, Skeleton } from '@/components/ui'
import { summarizeRatings } from '@/features/reports/ratings/shared/summarize-ratings'
import { getPageLoadTime } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  gameId: string
  deviceId: string
  /** "this device" or "my AYN Odin 2". */
  place: string
  isShownWithoutReports?: boolean
  sentRatings?: RouterOutput['reportRatings']['counts']
}

export function ReportComparisonRow(props: Props) {
  const { gameId, deviceId } = props
  const { data: ratings, isPending } = api.reportRatings.counts.useQuery(
    { gameId, deviceId },
    { initialData: props.sentRatings, initialDataUpdatedAt: getPageLoadTime },
  )
  if (isPending) {
    return (
      <ListRow
        title={<Skeleton className="my-1 h-4 w-44" />}
        detail={<Skeleton className="my-0.5 h-4 w-28" />}
      />
    )
  }
  if (!ratings) return null

  const { verdict, total, newestAt } = summarizeRatings(ratings)
  if (!verdict && !props.isShownWithoutReports) return null

  return (
    <ListRow
      href={`/games/${gameId}?deviceIds=${deviceId}`}
      title={verdict ? `${verdict.label} on ${props.place}` : 'No reports'}
      detail={
        verdict ? (
          <span className="block max-desk:@container/facts">
            <ReportFacts count={verdict.count} total={total} newestAt={newestAt} />
          </span>
        ) : (
          `On ${props.place}`
        )
      }
      trailing={
        <>
          {verdict && <RatingRail rank={verdict.rank} />}
          <ChevronRight aria-hidden className="size-4.5 shrink-0 text-soft" />
        </>
      }
    />
  )
}
