import { type ReactNode } from 'react'
import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { isRatingShown, type ShownRatings } from '@/utils/shown-ratings'
import { formatCountLabel } from '@/utils/text'

const REPORTS_PER_DOT = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]

/** New dots drop in from the worst rating to the best. */
const COLUMN_DELAY_MS = 12

interface RatingTotal {
  rank: PerformanceRank
  label: string
  count: number
}

interface Props {
  ratings: readonly RatingTotal[]
  /** The others fade. */
  shownRatings?: ShownRatings
  rows?: number
  dotsPerRow?: number
  /** Stands on the left of what one dot counts. */
  summary?: ReactNode
  /** A control under the dots that names every rating, so the matrix does not. */
  children?: ReactNode
  /** Only the dots, for a card that states the numbers itself. */
  isBare?: boolean
  className?: string
}

export function RatingMatrix(props: Props) {
  const rows = props.rows ?? 12
  const dotsPerRow = props.dotsPerRow ?? 3
  const ratings = props.ratings.toSorted((a, b) => b.rank - a.rank)
  const highest = Math.max(0, ...ratings.map((rating) => rating.count))
  const reportsPerDot =
    REPORTS_PER_DOT.find((size) => highest / size <= rows * dotsPerRow) ??
    Math.ceil(highest / (rows * dotsPerRow))

  return (
    <figure className={cn('@container max-w-140', props.className)}>
      <ol className="flex">
        {ratings.map((rating, position) => (
          <li key={rating.rank} className="group min-w-0 flex-1 text-center">
            <span
              aria-hidden
              className={cn(
                'flex flex-wrap-reverse content-start bg-[radial-gradient(circle,var(--dot)_0_20%,transparent_24%)] transition-opacity',
                !isRatingShown(props.shownRatings ?? [], rating.rank) && 'opacity-20',
                getRatingColors(rating.rank).fill,
              )}
              style={{
                aspectRatio: `${dotsPerRow} / ${rows}`,
                backgroundSize: `${100 / dotsPerRow}% ${100 / rows}%`,
              }}
            >
              {Array.from({ length: getDotCount(rating.count, reportsPerDot) }, (_, index) => (
                <span
                  key={index}
                  className="aspect-square p-[3.5%] transition-[translate,opacity] duration-250 ease-spring starting:-translate-y-3 starting:opacity-0"
                  style={{
                    width: `${100 / dotsPerRow}%`,
                    transitionDelay: `${position * COLUMN_DELAY_MS}ms`,
                  }}
                >
                  <span className="block size-full rounded-full bg-current shadow-[inset_1px_1px_2px_rgb(255_255_255/0.5)]" />
                </span>
              ))}
            </span>
            <span
              className={cn(
                props.children || props.isBare
                  ? 'sr-only'
                  : 'mt-2 block text-[0.78rem] leading-4 tracking-tight wrap-normal @max-[27rem]:text-[0.6875rem] @max-[27rem]:group-even:pt-4',
                rating.count > 0 ? 'font-semibold' : 'text-soft',
              )}
            >
              {rating.label || '\u00a0'}
              <span className="sr-only">{`: ${formatCountLabel('report', rating.count)}`}</span>
            </span>
          </li>
        ))}
      </ol>
      {props.children}
      {!props.isBare && (
        <figcaption className="mt-2.5 flex flex-wrap justify-between gap-x-3 text-sm text-soft">
          {props.summary}
          <span>
            {highest > 0
              ? `One dot is ${reportsPerDot.toLocaleString('en')} ${reportsPerDot === 1 ? 'report' : 'reports'}`
              : '\u00a0'}
          </span>
        </figcaption>
      )}
    </figure>
  )
}

function getDotCount(count: number, reportsPerDot: number) {
  return count === 0 ? 0 : Math.max(1, Math.round(count / reportsPerDot))
}
