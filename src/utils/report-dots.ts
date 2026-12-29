import { firstBy, sum } from 'remeda'
import { isRatingShown, type ShownRatings } from './shown-ratings'

/** The rating of each hole of a row, the best on the right, null for an empty hole. One dot is one
 *  report. With more reports than holes the ratings keep their proportions. `counts` starts with
 *  the best rating. */
export function toReportDots(
  counts: readonly number[],
  holes: number,
  shownRatings: ShownRatings,
): (number | null)[] {
  const ranks = shareDots(counts, holes).flatMap((dots, index) =>
    Array<number>(dots).fill(index + 1),
  )
  return Array.from({ length: holes }, (_, index) => {
    const rank = ranks[index]
    return rank !== undefined && isRatingShown(shownRatings, rank) ? rank : null
  }).toReversed()
}

/** Every rating with reports gets at least one dot, the others follow their share. */
function shareDots(counts: readonly number[], holes: number): number[] {
  const total = sum(counts)
  if (total <= holes) return [...counts]

  const shares = counts.map((count) => (count / total) * holes)
  const dots = shares.map((share) => (share > 0 ? Math.max(1, Math.floor(share)) : 0))
  const missing = holes - sum(dots)
  const step = Math.sign(missing)

  for (let moved = 0; moved < Math.abs(missing); moved++) {
    const furthest = firstBy(
      dots
        .map((count, index) => ({ index, count, gap: step * ((shares[index] ?? 0) - count) }))
        .filter(({ count }) => step > 0 || count > 1),
      [({ gap }) => gap, 'desc'],
    )
    if (furthest) dots[furthest.index] = furthest.count + step
  }
  return dots
}
