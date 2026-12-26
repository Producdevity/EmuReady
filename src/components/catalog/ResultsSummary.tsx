import { type ReactNode } from 'react'
import { GoodReports } from '@/components/listings/GoodReports'
import { RatingMatrix, Verdict } from '@/components/ui'
import { toRatingShare } from '@/features/reports/shared/good-ratings'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { toMatrixRatings } from './matrix-ratings'

interface Props {
  ratings: RatingCounts
  /** Stands above the rating, and says whose reports these are if the page does not. */
  title?: string
  labels: ReadonlyMap<number, string>
  /** Takes the place of the ratings when there are no reports. */
  emptyText: ReactNode
  /** Stands under empty dots instead, so the panel keeps its size when other reports are chosen. */
  emptyNote?: string
}

export function ResultsSummary(props: Props) {
  const { ratings, labels } = props
  const rank = verdictRank(new Map(ratings.map((count, index) => [index + 1, count])))
  if (rank === null && !props.emptyNote) {
    return <div className="pt-3 pb-1">{props.emptyText}</div>
  }

  return (
    <>
      <p className="text-soft">{props.title ?? 'Most common rating'}</p>
      {rank === null ? (
        <Verdict isMuted label="No reports" />
      ) : (
        <Verdict rank={rank} label={labels.get(rank) ?? '\u00a0'} />
      )}
      <RatingMatrix
        ratings={toMatrixRatings(ratings, labels)}
        rows={7}
        dotsPerRow={3}
        className="mt-3 max-desk:max-w-none"
      />
      <p className="mt-2.5 text-lg text-pretty">
        {rank === null ? props.emptyNote : <GoodReports {...toRatingShare(ratings)} />}
      </p>
    </>
  )
}
