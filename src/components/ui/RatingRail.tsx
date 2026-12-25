import { getRatingColors, RATING_COUNT } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'

interface Props {
  rank: PerformanceRank
  className?: string
}

/** The place of a rating between the worst and the best. The label next to it carries the text. */
export function RatingRail(props: Props) {
  const position = ((RATING_COUNT - props.rank + 0.5) / RATING_COUNT) * 100

  return (
    <span
      aria-hidden
      className={cn(
        'relative block h-3 w-22 shrink-0 [print-color-adjust:exact] bg-[radial-gradient(circle,var(--dot)_2.7px,transparent_3.3px)] bg-size-[12.5%_100%]',
        props.className,
      )}
    >
      <span
        className={cn(
          'absolute inset-y-0 size-3 [print-color-adjust:exact] -translate-x-1/2 rounded-full bg-current ring-[2.5px] ring-surface',
          getRatingColors(props.rank).fill,
        )}
        style={{ left: `${position}%` }}
      />
    </span>
  )
}
