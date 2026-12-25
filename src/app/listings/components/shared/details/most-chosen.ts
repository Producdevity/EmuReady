import { type ReportRatings } from '@/features/reports/ratings/shared/report-ratings.schemas'

interface MostChosen {
  rank: number
  label: string
  count: number
  total: number
}

/** The rating that most reports chose, the better one of two with the same count. */
export function getMostChosen(ratings: ReportRatings): MostChosen | null {
  const total = ratings.reduce((sum, rating) => sum + rating.count, 0)
  const [first] = ratings.toSorted((a, b) => b.count - a.count || a.rank - b.rank)
  return first && total > 0 ? { ...first, total } : null
}

export function describeMostChosen(mostChosen: MostChosen): string {
  const { count, label, total } = mostChosen
  if (count < total) return `${count} of ${total} reports are ${label}`
  if (total === 1) return `1 report, rated ${label}`
  return total === 2 ? `Both reports are ${label}` : `All ${total} reports are ${label}`
}
