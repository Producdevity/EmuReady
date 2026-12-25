import { getRatingColors } from '@/data/ratings'
import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'
import { cn } from '@/lib/utils'
import { isRatingShown, type ShownRatings } from '@/utils/shown-ratings'

const SMALLEST_DOT = 4
const DOT_GROWTH = 9
/** Below this many reports for one rating the dots stay smaller, so few reports look like few. */
const FULL_SIZE_FROM = 15

interface Props {
  ratings: RatingCounts
  /** The others fade. */
  shownRatings: ShownRatings
}

/** How the reports are spread over the ratings, the worst rating first. */
export function RatingDots(props: Props) {
  const highest = Math.max(...props.ratings)
  const scale = highest / Math.min(1, 0.42 + highest / (FULL_SIZE_FROM / 0.58))

  return (
    <span
      aria-hidden
      className="grid h-5 grid-cols-8 place-items-center rounded-full bg-well shadow-sunken"
    >
      {props.ratings
        .map((count, index) => {
          const rank = index + 1
          const size =
            count === 0 ? SMALLEST_DOT : SMALLEST_DOT + DOT_GROWTH * (count / scale) ** 0.7
          return (
            <span
              key={rank}
              className={cn(
                'rounded-full bg-current transition-opacity',
                count === 0 ? 'text-dot' : getRatingColors(rank).fill,
                count > 0 && !isRatingShown(props.shownRatings, rank) && 'opacity-20',
              )}
              style={{ width: size, height: size }}
            />
          )
        })
        .reverse()}
    </span>
  )
}
