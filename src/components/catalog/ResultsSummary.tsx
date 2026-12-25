import { type ReactNode } from 'react'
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
}

export function ResultsSummary(props: Props) {
  const { ratings, labels } = props
  const { good, total } = toRatingShare(ratings)
  const rank = verdictRank(new Map(ratings.map((count, index) => [index + 1, count])))
  if (rank === null) return <div className="pt-3 pb-1">{props.emptyText}</div>

  return (
    <>
      <p className="text-soft">{props.title ?? 'Most common rating'}</p>
      <Verdict rank={rank} label={labels.get(rank) ?? '\u00a0'} />
      <RatingMatrix
        ratings={toMatrixRatings(ratings, labels)}
        rows={7}
        dotsPerRow={3}
        className="mt-3"
      />
      <p className="mt-2.5 text-lg text-pretty tabular-nums">
        <strong className="font-bold">{good.toLocaleString('en')}</strong>
        {` of ${total.toLocaleString('en')} ${total === 1 ? 'report is' : 'reports are'} Great or better`}
      </p>
    </>
  )
}
