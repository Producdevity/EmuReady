import { newestDate } from '@/features/reports/shared/newest-date'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { type ReportRatings } from './report-ratings.schemas'

export interface RatingSummary {
  total: number
  /** The rating that most reports give. Null without reports. */
  verdict: ReportRatings[number] | null
  newestAt: Date | null
}

export function summarizeRatings(ratings: ReportRatings): RatingSummary {
  const rank = verdictRank(new Map(ratings.map((rating) => [rating.rank, rating.count])))
  return {
    total: ratings.reduce((sum, rating) => sum + rating.count, 0),
    verdict: ratings.find((rating) => rating.rank === rank) ?? null,
    newestAt: newestDate(ratings.map((rating) => rating.newestAt)),
  }
}
