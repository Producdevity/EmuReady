import { useState } from 'react'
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
  const [shown, setShown] = useState({ counts, changes: 0 })
  if (counts && counts !== shown.counts) {
    setShown({ counts, changes: shown.counts ? shown.changes + 1 : 0 })
  }
  if (isError || total === 0) return null

  return (
    <div className={props.className}>
      {counts ? (
        <RatingMatrix
          ratings={counts}
          rows={props.rows}
          dotsPerRow={props.dotsPerRow}
          drop={shown.changes}
        />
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
