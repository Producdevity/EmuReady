import { verdictRank } from './verdict-rank'

interface RatingScale {
  id: number
  rank: number
  label: string
}

interface RatingTally {
  performanceId: number
  count: number
}

/** The rating that most of the counted reports give, with their number. */
export function findVerdict(tallies: readonly RatingTally[], scales: readonly RatingScale[]) {
  const rankById = new Map(scales.map((scale) => [scale.id, scale.rank]))
  const countsByRank = new Map<number, number>()
  for (const { performanceId, count } of tallies) {
    const rank = rankById.get(performanceId)
    if (rank !== undefined) countsByRank.set(rank, (countsByRank.get(rank) ?? 0) + count)
  }

  const rank = verdictRank(countsByRank)
  const scale = scales.find((candidate) => candidate.rank === rank)
  if (!scale) return null
  return { rank: scale.rank, label: scale.label, count: countsByRank.get(scale.rank) ?? 0 }
}
