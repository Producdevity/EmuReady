import { RatingMatrix, Skeleton, Slider, Verdict } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { formatCountLabel } from '@/utils/text'
import { type GameRating, useGameRatings } from './useGameRatings'

interface Props {
  performance: GameReportFacets['handheld']['performance']
  total: number
  /** The ratings that are shown. None means all of them. */
  selectedIds: number[]
  onMinimumChange: (ratings: GameRating[]) => void
}

export function GameRatingOverview(props: Props) {
  const { ratings, verdict } = useGameRatings(props.performance)

  if (!verdict) {
    return (
      <div className="rounded-card bg-well p-4.5 shadow-sunken-deep">
        <Verdict label="Untested">There are no reports for this game.</Verdict>
      </div>
    )
  }

  const worstFirst = ratings?.toReversed() ?? []
  const minimumIndex = Math.max(
    0,
    worstFirst.findIndex((rating) => props.selectedIds.includes(rating.id)),
  )

  return (
    <div className="space-y-4 rounded-card bg-well p-4.5 shadow-sunken-deep">
      <Verdict label={verdict.label} rank={verdict.rank}>
        <span className="text-ink tabular-nums">
          {`${verdict.count} of ${formatCountLabel('report', props.total)}`}
        </span>
      </Verdict>
      {ratings ? (
        <>
          <RatingMatrix
            ratings={ratings}
            rows={6}
            dotsPerRow={3}
            minimumRank={minimumIndex > 0 ? worstFirst[minimumIndex]?.rank : undefined}
          />
          <Slider
            label="Minimum rating"
            lit="after"
            stops={worstFirst.map((rating, index) => ({
              label: index === 0 ? 'Any' : rating.label,
              className: getRatingColors(rating.rank).fill,
            }))}
            value={minimumIndex}
            onChange={(index) => props.onMinimumChange(index === 0 ? [] : worstFirst.slice(index))}
          />
        </>
      ) : (
        <Skeleton className="h-48 rounded-control" />
      )}
    </div>
  )
}
