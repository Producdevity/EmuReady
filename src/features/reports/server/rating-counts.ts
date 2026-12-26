import { RATING_COUNT } from '@/data/ratings'
import { type ReportGroup } from '@/features/reports/server/report-counts.repository'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'

type RankLookup = ReadonlyMap<number, number>

export function noRatings(): RatingCounts {
  return Array.from({ length: RATING_COUNT }, () => 0)
}

export function addRating(ratings: RatingCounts, rank: number | undefined, count: number) {
  if (rank !== undefined && rank >= 1 && rank <= RATING_COUNT) ratings[rank - 1] += count
}

export function sumRatings(
  groups: readonly Pick<ReportGroup<unknown>, 'performanceId' | 'count'>[],
  ranks: RankLookup,
) {
  const ratings = noRatings()
  for (const group of groups) addRating(ratings, ranks.get(group.performanceId), group.count)
  return ratings
}

/** Adds the groups up per option; a group whose option is undefined is left out. */
export function ratingsPerOption<Key, Option>(
  groups: readonly ReportGroup<Key>[],
  ranks: RankLookup,
  optionOf: (key: Key) => Option | undefined,
): Map<Option, RatingCounts> {
  const perOption = new Map<Option, RatingCounts>()
  for (const group of groups) {
    const option = optionOf(group.key)
    if (option === undefined) continue
    const ratings = perOption.get(option) ?? noRatings()
    addRating(ratings, ranks.get(group.performanceId), group.count)
    perOption.set(option, ratings)
  }
  return perOption
}

/** Adds the options up per group; an option whose group is undefined is left out. */
export function addUpRatings<Option, Group>(
  perOption: ReadonlyMap<Option, RatingCounts>,
  groupOf: (option: Option) => Group | undefined,
): Map<Group, RatingCounts> {
  const perGroup = new Map<Group, RatingCounts>()
  for (const [option, ratings] of perOption) {
    const group = groupOf(option)
    if (group === undefined) continue
    const total = perGroup.get(group) ?? noRatings()
    ratings.forEach((count, index) => addRating(total, index + 1, count))
    perGroup.set(group, total)
  }
  return perGroup
}

export function subtractRatings(from: RatingCounts, ratings: RatingCounts): RatingCounts {
  return from.map((count, index) => Math.max(0, count - (ratings[index] ?? 0)))
}

export function totalOf(ratings: RatingCounts): number {
  return ratings.reduce((total, count) => total + count, 0)
}
