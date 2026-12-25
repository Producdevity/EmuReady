'use client'

import { ChevronRight } from 'lucide-react'
import { ListRow, RatingRail, Skeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { describeMostChosen, getMostChosen } from './most-chosen'

interface Props {
  gameId: string
  deviceId: string
  text: string
  isShownWithoutReports?: boolean
}

export function ReportComparisonRow(props: Props) {
  const { gameId, deviceId } = props
  const { data: ratings, isPending } = api.reportRatings.counts.useQuery({ gameId, deviceId })
  if (isPending) {
    return (
      <ListRow
        title={<Skeleton className="my-1 h-4 w-44" />}
        detail={<Skeleton className="my-0.5 h-4 w-28" />}
      />
    )
  }
  if (!ratings) return null

  const mostChosen = getMostChosen(ratings)
  if (!mostChosen && !props.isShownWithoutReports) return null

  return (
    <ListRow
      href={`/games/${gameId}?deviceIds=${deviceId}`}
      title={mostChosen ? describeMostChosen(mostChosen) : 'No reports'}
      detail={props.text}
      trailing={
        <>
          {mostChosen && <RatingRail rank={mostChosen.rank} />}
          <ChevronRight aria-hidden className="size-4.5 shrink-0 text-soft" />
        </>
      }
    />
  )
}
