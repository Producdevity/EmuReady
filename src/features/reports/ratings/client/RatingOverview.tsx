import { RatingMatrix } from '@/components/ui'
import { RATING_COUNT } from '@/data/ratings'
import { type useReportRatings } from './useReportRatings'

const NO_COUNTS = Array.from({ length: RATING_COUNT }, (_, index) => ({
  rank: index + 1,
  label: '',
  count: 0,
}))

interface Props {
  ratings: ReturnType<typeof useReportRatings>
  rows: number
  dotsPerRow: number
  className?: string
}

/** The rating matrix, with empty holes until its counts are there. */
export function RatingOverview(props: Props) {
  return (
    <div className={props.className}>
      <RatingMatrix
        ratings={props.ratings.counts ?? NO_COUNTS}
        rows={props.rows}
        dotsPerRow={props.dotsPerRow}
        className="max-desk:max-w-none"
      />
    </div>
  )
}
