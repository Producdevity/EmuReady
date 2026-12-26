import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { toReportDots } from '@/utils/report-dots'
import { type ShownRatings } from '@/utils/shown-ratings'
import dots from './rating-dots.module.css'

interface Props {
  /** The number of reports per rating, the best rating first. */
  counts: readonly number[]
  holes: number
  /** The reports with another rating leave an empty hole. */
  shownRatings?: ShownRatings
}

/** The reports of one entry of a list, one dot each. The numbers next to it carry the text. */
export function ReportDots(props: Props) {
  const row = toReportDots(props.counts, props.holes, props.shownRatings ?? [])

  return (
    <span aria-hidden className="block h-5 rounded-full bg-well px-1.5 shadow-sunken">
      <span className="@container block">
        <span className={cn(dots.dots, dots.row)} style={{ '--columns': props.holes }}>
          {row.map((rank, index) => (
            <span
              key={index}
              className={cn(
                dots.dot,
                dots.rowDot,
                rank === null ? dots.empty : getRatingColors(rank).fill,
              )}
              style={{ '--place': props.holes - 1 - index }}
            />
          ))}
        </span>
      </span>
    </span>
  )
}
