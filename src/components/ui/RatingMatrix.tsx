'use client'

import { type ReactNode, useRef } from 'react'
import { getRatingColors } from '@/data/ratings'
import { useWasSeen } from '@/hooks/useWasSeen'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { isRatingShown, type ShownRatings } from '@/utils/shown-ratings'
import { formatCountLabel } from '@/utils/text'
import { useHoleWave, WAVE_STEP_MS } from './useHoleWave'
import dots from './rating-dots.module.css'

const REPORTS_PER_DOT = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]

/** Dots move one after the other, those of one rating within this time. */
const DOT_STEP_MS = 12
const ROW_STEP_MS = 34
const MAX_TURN_DELAY_MS = 170

interface RatingTotal {
  rank: PerformanceRank
  label: string
  count: number
}

interface Props {
  ratings: readonly RatingTotal[]
  /** The dots of the others sink into their holes. */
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

/** How the reports are spread over the ratings. The holes stay the same, only the dots change. */
export function RatingMatrix(props: Props) {
  const matrixRef = useRef<HTMLDivElement>(null)
  const { ref: figureRef, wasSeen } = useWasSeen('0px 0px -60px')
  const rows = props.rows ?? 12
  const dotsPerRow = props.dotsPerRow ?? 3
  const ratings = props.ratings.toSorted((a, b) => b.rank - a.rank)
  const highest = Math.max(0, ...ratings.map((rating) => rating.count))
  const reportsPerDot =
    REPORTS_PER_DOT.find((size) => highest / size <= rows * dotsPerRow) ??
    Math.ceil(highest / (rows * dotsPerRow))

  useHoleWave(matrixRef, ratings.map((rating) => rating.count).join())

  return (
    <figure ref={figureRef} className={cn('@container max-w-140', props.className)}>
      <div
        ref={matrixRef}
        className={cn(dots.dots, dots.matrix, !wasSeen && dots.unseen)}
        style={{ '--columns': ratings.length * dotsPerRow, '--rows': rows }}
      >
        <ol className="flex">
          {ratings.map((rating, position) => (
            <li key={rating.rank} className="group min-w-0 flex-1 text-center">
              <span aria-hidden className={cn(dots.column, getRatingColors(rating.rank).fill)}>
                <span className={cn(dots.holes, dots.narrow)} />
                <span data-holes className={cn(dots.holes, dots.wide)} />
                {Array.from({ length: rows * dotsPerRow }, (_, index) => (
                  <span
                    key={index}
                    className={cn(
                      dots.dot,
                      dots.matrixDot,
                      index >= getDotCount(rating.count, reportsPerDot) && dots.away,
                      !isRatingShown(props.shownRatings ?? [], rating.rank) && dots.sunk,
                    )}
                    style={{
                      '--rows-above': rows - Math.floor(index / dotsPerRow),
                      '--drop': `${position * WAVE_STEP_MS + Math.floor(index / dotsPerRow) * ROW_STEP_MS + (index % dotsPerRow) * DOT_STEP_MS}ms`,
                      '--turn': `${Math.min(index * DOT_STEP_MS, MAX_TURN_DELAY_MS)}ms`,
                    }}
                  />
                ))}
              </span>
              <span
                className={cn(
                  props.children || props.isBare
                    ? 'sr-only'
                    : 'mt-2 block text-[0.78rem] leading-4 tracking-tight wrap-normal @max-[27rem]:text-[0.6875rem] @max-[27rem]:group-even:pt-[1rem] @max-[12rem]:mx-auto @max-[12rem]:text-start @max-[12rem]:[writing-mode:vertical-rl] @max-[12rem]:group-even:pt-0',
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
      </div>
      {!props.isBare && (
        <figcaption className="mt-2.5 flex flex-wrap justify-between gap-x-3 text-sm text-soft">
          {props.summary}
          <span>
            {highest > 0
              ? `1 dot = ${reportsPerDot.toLocaleString('en')} ${reportsPerDot === 1 ? 'report' : 'reports'}`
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
