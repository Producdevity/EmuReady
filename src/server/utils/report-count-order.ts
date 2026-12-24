import { Prisma } from '@orm/client'

interface CountedId {
  id: string
  count: number
}

/** Prisma orders by a relation count but not by a filtered one. Equal counts keep their order. */
export function idsByReportCount(entries: CountedId[], direction: Prisma.SortOrder): string[] {
  const sign = direction === Prisma.SortOrder.desc ? -1 : 1
  return entries.toSorted((a, b) => sign * (a.count - b.count)).map((entry) => entry.id)
}

export function inIdOrder<Row extends { id: string }>(rows: Row[], ids: string[]): Row[] {
  const rowsById = new Map(rows.map((row) => [row.id, row]))
  return ids.flatMap((id) => rowsById.get(id) ?? [])
}
