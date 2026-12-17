export function calculateWilsonScore(upvotes: number, downvotes: number): number {
  const n = upvotes + downvotes

  if (n === 0) return 0.5

  const z = 0.675
  const phat = upvotes / n

  const wilsonLower =
    (phat + (z * z) / (2 * n) - z * Math.sqrt((phat * (1 - phat) + (z * z) / (4 * n)) / n)) /
    (1 + (z * z) / n)

  let score: number

  if (phat === 1.0) {
    score = 1.0 - 0.05 / Math.sqrt(n)
  } else if (phat === 0.0) {
    score = 0.05 / Math.sqrt(n)
  } else {
    const confidenceFactor = 1 - Math.exp(-n / 3)
    score = wilsonLower + (phat - wilsonLower) * confidenceFactor * 0.5
  }

  return score
}

export function wilsonPercent(upvotes: number, downvotes: number): number {
  return Math.round(calculateWilsonScore(upvotes, downvotes) * 100)
}
