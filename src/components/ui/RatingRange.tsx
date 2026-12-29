import { X } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { getRatingColors } from '@/data/ratings'
import { type PerformanceRank } from '@/types/api'
import {
  getRatingEnds,
  isRatingShown,
  type ShownRatings,
  shownRatingsText,
} from '@/utils/shown-ratings'
import { RangeSlider } from './form/RangeSlider'
import { RatingMatrix } from './RatingMatrix'

interface Props {
  /** Every rating, the best first. */
  ratings: readonly { rank: PerformanceRank; label: string; count: number }[]
  shown: ShownRatings
  /** While the slider moves. */
  onChange: (shown: number[]) => void
  /** Once per move of the slider, and after the filter is removed. */
  onFinish: (shown: number[]) => void
  rows: number
  dotsPerRow?: number
  summary?: ReactNode
}

/** How the reports are spread over the ratings, and a slider that chooses the ones to show. */
export function RatingRange(props: Props) {
  const { ratings, shown } = props
  const sectionRef = useRef<HTMLElement>(null)
  const unfinished = useRef<number[]>(null)
  const worstFirst = ratings.toReversed()
  const last = worstFirst.length - 1
  const areNamesLoaded = ratings.every((rating) => rating.label !== '')
  const nameOf = (rank: number) => ratings.find((rating) => rating.rank === rank)?.label ?? ''

  function getEnds(): [low: number, high: number] {
    if (shown.length === 0) return [0, last]
    const { worst, best } = getRatingEnds(shown)
    return [
      worstFirst.findIndex((rating) => rating.rank === worst),
      worstFirst.findIndex((rating) => rating.rank === best),
    ]
  }

  function change(next: number[]) {
    unfinished.current = next
    props.onChange(next)
  }

  function finish() {
    if (!unfinished.current) return
    props.onFinish(unfinished.current)
    unfinished.current = null
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Rating"
      className="rounded-card bg-well px-4.5 pt-4 pb-3.5 shadow-sunken-deep"
    >
      <h2 className="mb-3 flex items-center gap-3 leading-6 font-semibold">
        <span className="mr-auto">Rating</span>
        <span aria-live="polite">{areNamesLoaded && shownRatingsText(shown, nameOf)}</span>
        <button
          type="button"
          aria-label="Clear Rating"
          disabled={shown.length === 0}
          onClick={() => {
            change([])
            finish()
            sectionRef.current?.querySelector('input')?.focus()
          }}
          className="-my-2.5 -mr-3.5 -ml-3 grid size-11 shrink-0 cursor-pointer place-items-center rounded-button hover:text-accent focus-visible:-outline-offset-3 disabled:invisible"
        >
          <X aria-hidden className="size-4.5" />
        </button>
      </h2>
      <RatingMatrix
        ratings={ratings}
        shownRatings={shown}
        rows={props.rows}
        dotsPerRow={props.dotsPerRow}
        summary={props.summary}
      >
        <RangeSlider
          labels={['Lowest rating', 'Highest rating']}
          stops={worstFirst.map((rating) => ({
            label: rating.label,
            className: getRatingColors(rating.rank).fill,
          }))}
          value={getEnds()}
          isLit={(index) => isRatingShown(shown, worstFirst[index].rank)}
          onChange={([low, high]) =>
            change(
              low === 0 && high === last
                ? []
                : worstFirst.slice(low, high + 1).map((rating) => rating.rank),
            )
          }
          onFinish={finish}
          className="mt-2.5"
        />
      </RatingMatrix>
    </section>
  )
}
