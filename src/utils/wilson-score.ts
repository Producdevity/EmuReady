const NO_VOTES_SCORE = 0.5
const Z_FOR_50_PERCENT_CONFIDENCE = 0.675
const UNANIMOUS_UNCERTAINTY = 0.05
const VOTES_TO_TRUST_OBSERVED_RATE = 3
const OBSERVED_RATE_WEIGHT = 0.5

export function calculateWilsonScore(upvotes: number, downvotes: number): number {
  const n = upvotes + downvotes
  if (n === 0) return NO_VOTES_SCORE

  const upvoteRate = upvotes / n
  if (upvoteRate === 1) return 1 - UNANIMOUS_UNCERTAINTY / Math.sqrt(n)
  if (upvoteRate === 0) return UNANIMOUS_UNCERTAINTY / Math.sqrt(n)

  const z = Z_FOR_50_PERCENT_CONFIDENCE
  const wilsonLowerBound =
    (upvoteRate +
      (z * z) / (2 * n) -
      z * Math.sqrt((upvoteRate * (1 - upvoteRate) + (z * z) / (4 * n)) / n)) /
    (1 + (z * z) / n)
  const confidence = 1 - Math.exp(-n / VOTES_TO_TRUST_OBSERVED_RATE)

  return wilsonLowerBound + (upvoteRate - wilsonLowerBound) * confidence * OBSERVED_RATE_WEIGHT
}

export function wilsonPercent(upvotes: number, downvotes: number): number {
  return Math.round(calculateWilsonScore(upvotes, downvotes) * 100)
}
