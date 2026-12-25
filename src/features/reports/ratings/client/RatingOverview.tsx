import { RatingMatrix, Skeleton } from '@/components/ui'
import { type useReportRatings } from './useReportRatings'

const RATING_COUNT = 8

interface Props {
  ratings: ReturnType<typeof useReportRatings>
  rows: number
  dotsPerRow: number
  className?: string
}

/** The rating matrix once its counts are there. Shows nothing without reports. */
export function RatingOverview(props: Props) {
  const { counts, total, isError } = props.ratings
  if (isError || total === 0) return null

  return (
    <div className={props.className}>
      {counts ? (
        <RatingMatrix ratings={counts} rows={props.rows} dotsPerRow={props.dotsPerRow} />
      ) : (
        <div
          className="mb-13.5"
          style={{ aspectRatio: `${RATING_COUNT * props.dotsPerRow} / ${props.rows}` }}
        >
          <Skeleton className="size-full rounded-control" />
        </div>
      )}
    </div>
  )
}
