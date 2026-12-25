import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { formatCountLabel } from '@/utils/text'

const COLUMN_DELAY_MS = 12
const REPORTS_PER_DOT = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]

interface RatingTotal {
  rank: PerformanceRank
  label: string
  count: number
}

interface Props {
  ratings: readonly RatingTotal[]
  /** Fades the ratings that are worse than this one. */
  minimumRank?: PerformanceRank
  rows?: number
  dotsPerRow?: number
  /** Drops the dots into place each time it changes. Without it they stand still. */
  drop?: number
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
    <figure className={cn('@container', props.className)}>
      <ol className="flex">
        {ratings.map((rating, ratingIndex) => (
          <li key={rating.rank} className="group min-w-0 flex-1 text-center">
            <span
              aria-hidden
              className={cn(
                'flex flex-wrap-reverse content-start bg-[radial-gradient(circle,var(--dot)_0_20%,transparent_24%)] transition-opacity',
                props.minimumRank !== undefined && rating.rank > props.minimumRank && 'opacity-20',
                getRatingColors(rating.rank).fill,
              )}
              style={{
                aspectRatio: `${dotsPerRow} / ${rows}`,
                backgroundSize: `${100 / dotsPerRow}% ${100 / rows}%`,
              }}
            >
              {Array.from({ length: getDotCount(rating.count, reportsPerDot) }, (_, index) => (
                <span
                  key={`${props.drop ?? 0}-${index}`}
                  className={cn(
                    'aspect-square p-[3.5%]',
                    Boolean(props.drop) && 'motion-safe:animate-drop',
                  )}
                  style={{
                    width: `${100 / dotsPerRow}%`,
                    animationDelay: `${(ratingIndex * dotsPerRow + (index % dotsPerRow)) * COLUMN_DELAY_MS}ms`,
                  }}
                >
                  <span className="block size-full rounded-full bg-current shadow-[inset_1px_1px_2px_rgb(255_255_255/0.5)]" />
                </span>
              ))}
            </span>
            <span
              className={cn(
                'mt-2 block text-[0.78rem] leading-4 tracking-tight @max-[27rem]:text-[0.6875rem] @max-[27rem]:group-even:pt-4',
                rating.count > 0 ? 'font-semibold' : 'text-soft',
              )}
            >
              {rating.label}
              <span className="sr-only">{`: ${formatCountLabel('report', rating.count)}`}</span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2.5 text-sm text-soft">
        {`One dot is ${formatCountLabel('report', reportsPerDot)}`}
      </figcaption>
    </figure>
  )
}

function getDotCount(count: number, reportsPerDot: number) {
  return count === 0 ? 0 : Math.max(1, Math.round(count / reportsPerDot))
}
