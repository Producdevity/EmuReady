interface DatedItem {
  id: string
  createdAt: Date
}

export function newest<A extends DatedItem, B extends DatedItem>(
  first: A[],
  second: B[],
  limit: number,
) {
  return [...first, ...second]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
    .slice(0, limit)
}
