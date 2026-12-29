import { paginationResult, type ResolvedPagination } from '@/server/utils/pagination'
import { reportCount } from '@/utils/report-count'
import { Prisma } from '@orm'

interface RankedItem {
  id: string
  _count: Parameters<typeof reportCount>[0]
}

export function rankByReports<T extends RankedItem>(rows: T[], direction: Prisma.SortOrder) {
  const sign = direction === Prisma.SortOrder.asc ? 1 : -1
  return rows.sort(
    (a, b) => sign * (reportCount(a._count) - reportCount(b._count)) || a.id.localeCompare(b.id),
  )
}

export function inIdOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

export async function pageByReports<T extends { id: string }>(
  counts: RankedItem[],
  direction: Prisma.SortOrder,
  page: ResolvedPagination,
  load: (ids: string[]) => Promise<T[]>,
) {
  const ids = rankByReports(counts, direction)
    .slice(page.skip, page.skip + page.take)
    .map((row) => row.id)
  return {
    items: ids.length ? inIdOrder(ids, await load(ids)) : [],
    pagination: paginationResult(counts.length, page),
  }
}
