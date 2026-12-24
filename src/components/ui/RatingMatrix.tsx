import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { formatCountLabel } from '@/utils/text'

const DOTS_PER_ROW = 3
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
  className?: string
}

export function RatingMatrix(props: Props) {
  const rows = props.rows ?? 12
  const ratings = props.ratings.toSorted((a, b) => b.rank - a.rank)
  const highest = Math.max(0, ...ratings.map((rating) => rating.count))
  const reportsPerDot =
    REPORTS_PER_DOT.find((size) => highest / size <= rows * DOTS_PER_ROW) ??
    Math.ceil(highest / (rows * DOTS_PER_ROW))

  return (
    <figure className={cn('@container', props.className)}>
      <ol className="flex">
        {ratings.map((rating) => (
          <li key={rating.rank} className="group min-w-0 flex-1 text-center">
            <span
              aria-hidden
              className={cn(
                'flex flex-wrap-reverse content-start bg-[radial-gradient(circle,var(--dot)_0_20%,transparent_24%)] transition-opacity',
                props.minimumRank !== undefined && rating.rank > props.minimumRank && 'opacity-20',
                getRatingColors(rating.rank).fill,
              )}
              style={{
                aspectRatio: `${DOTS_PER_ROW} / ${rows}`,
                backgroundSize: `${100 / DOTS_PER_ROW}% ${100 / rows}%`,
              }}
            >
              {Array.from({ length: getDotCount(rating.count, reportsPerDot) }, (_, index) => (
                <span key={index} className="aspect-square w-1/3 p-[3.5%]">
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
              {rating.label || '\u00a0'}
              <span className="sr-only">{`: ${formatCountLabel('report', rating.count)}`}</span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2.5 text-sm text-soft">
        {highest > 0
          ? `One dot is ${reportsPerDot.toLocaleString('en')} ${reportsPerDot === 1 ? 'report' : 'reports'}`
          : '\u00a0'}
      </figcaption>
    </figure>
  )
}

function getDotCount(count: number, reportsPerDot: number) {
  return count === 0 ? 0 : Math.max(1, Math.round(count / reportsPerDot))
}
