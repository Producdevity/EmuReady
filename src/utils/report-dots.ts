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
  const row: (number | null)[] = Array.from({ length: holes }, (_, index) => {
    const rank = ranks[index]
    return rank !== undefined && isRatingShown(shownRatings, rank) ? rank : null
  })

  if (!row.some((rank) => rank !== null)) {
    const first = counts.findIndex(
      (count, index) => count > 0 && isRatingShown(shownRatings, index + 1),
    )
    if (first !== -1)
      row[Math.min(ranks.filter((rank) => rank <= first).length, holes - 1)] = first + 1
  }
  return row.toReversed()
}

function shareDots(counts: readonly number[], holes: number): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total <= holes) return [...counts]

  const shares = counts.map((count) => (count / total) * holes)
  const dots = shares.map(Math.floor)
  const left = holes - dots.reduce((sum, count) => sum + count, 0)
  shares
    .map((share, index) => ({ index, rest: share % 1 }))
    .toSorted((a, b) => b.rest - a.rest)
    .slice(0, left)
    .forEach(({ index }) => (dots[index] = (dots[index] ?? 0) + 1))
  return dots
}
