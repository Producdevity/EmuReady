// A tie goes to the worse rank (the higher number), so a verdict never promises more than the reports do.
export function verdictRank(countsByRank: ReadonlyMap<number, number>): number | null {
  let verdict: number | null = null
  let verdictCount = 0
  for (const [rank, count] of countsByRank) {
    if (count <= 0) continue
    if (count > verdictCount || (count === verdictCount && verdict !== null && rank > verdict)) {
      verdict = rank
      verdictCount = count
    }
  }
  return verdict
}
