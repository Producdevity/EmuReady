import { getRatingColors, RATING_COUNT } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import dots from './rating-dots.module.css'

const sizes = {
  md: '[--dot-size:12px] [--height:16px]',
  lg: '[--dot-size:18px] [--height:22px]',
}

interface Props {
  /** Null leaves the holes empty. */
  rank: PerformanceRank | null
  size?: keyof typeof sizes
  className?: string
}

/** The place of a rating between the worst and the best. The label next to it carries the text. */
export function RatingRail(props: Props) {
  return (
    <span
      aria-hidden
      className={cn('@container block w-22 shrink-0', sizes[props.size ?? 'md'], props.className)}
    >
      <span className={cn(dots.dots, dots.holes, dots.rail)}>
        {props.rank !== null && (
          <span
            className={cn(dots.dot, dots.railDot, getRatingColors(props.rank).fill)}
            style={{ '--position': RATING_COUNT - props.rank }}
          />
        )}
      </span>
    </span>
  )
}
