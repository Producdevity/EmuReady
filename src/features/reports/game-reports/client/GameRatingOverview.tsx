import { RatingRange, Skeleton } from '@/components/ui'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { type ListingType } from '@/schemas/common'
import { useGameRatings } from './useGameRatings'
import { type GameReportsState } from './useGameReportsState'

interface Props {
  type: ListingType
  performance: GameReportFacets['handheld']['performance']
  state: Pick<GameReportsState, 'performanceIds' | 'adjustFilter'>
}

export function GameRatingOverview(props: Props) {
  const { state } = props
  const ratings = useGameRatings(props.performance)
  if (!ratings) return <Skeleton className="h-68 rounded-card" />

  const chosen = ratings.filter((rating) => state.performanceIds.includes(rating.id))
  const ratingsOf = (ranks: number[]) => ratings.filter((rating) => ranks.includes(rating.rank))

  return (
    <RatingRange
      ratings={ratings}
      shown={chosen.length < ratings.length ? chosen.map((rating) => rating.rank) : []}
      rows={6}
      onChange={(ranks) =>
        state.adjustFilter(
          'performanceIds',
          ratingsOf(ranks).map((rating) => rating.id),
        )
      }
      onFinish={(ranks) =>
        filterAnalytics.select(
          props.type,
          'performance',
          ratingsOf(ranks).map((rating) => rating.label),
        )
      }
    />
  )
}
