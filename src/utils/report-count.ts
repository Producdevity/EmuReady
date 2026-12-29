export function reportCount(counts: { listings: number; pcListings: number }): number {
  return counts.listings + counts.pcListings
}
