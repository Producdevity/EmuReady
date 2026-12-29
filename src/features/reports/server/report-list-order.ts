import { Prisma } from '@orm/client'

type Direction = Prisma.SortOrder

type SharedOrder = Prisma.ListingOrderByWithRelationInput & Prisma.PcListingOrderByWithRelationInput

export interface ReportSort {
  sortField?: string | null
  sortDirection?: Direction | null
}

export interface ReportPosition {
  createdAt: Date
  id: string
}

function byDate(direction: Direction): SharedOrder[] {
  return [{ createdAt: direction }, { id: direction }]
}

/** The reports that follow `position` when ordered by date. */
export function reportsAfterWhere(
  position: ReportPosition,
  direction: Direction = Prisma.SortOrder.desc,
) {
  const beyond = <Value>(value: Value) =>
    direction === Prisma.SortOrder.desc ? { lt: value } : { gt: value }
  return {
    OR: [
      { createdAt: beyond(position.createdAt) },
      { createdAt: position.createdAt, id: beyond(position.id) },
    ],
  } satisfies Prisma.ListingWhereInput & Prisma.PcListingWhereInput
}

/** Expects one record more than `limit`, which shows whether another page follows. */
export function cursorPage<Report extends ReportPosition>(records: Report[], limit: number) {
  const items = records.slice(0, limit)
  return { items, next: records.length > limit ? (items.at(-1) ?? null) : null }
}

function sharedOrder(sortField: string | null | undefined, direction: Direction): SharedOrder[] {
  switch (sortField) {
    case 'game.title':
      return [{ game: { title: direction } }]
    case 'game.system.name':
      return [{ game: { system: { name: direction } } }]
    case 'emulator.name':
      return [{ emulator: { name: direction } }]
    case 'performance.rank':
      return [{ performance: { rank: direction } }, { successRate: Prisma.SortOrder.desc }]
    case 'author.name':
      return [{ author: { name: direction } }]
    case 'status':
      return [{ status: direction }]
    case 'deletedAt':
      return [{ deletedAt: direction }]
    case 'successRate':
      return [{ successRate: direction }]
    case 'votes':
      return [{ voteCount: direction }]
    default:
      return []
  }
}

function handheldOrder(
  sortField: string | null | undefined,
  direction: Direction,
): Prisma.ListingOrderByWithRelationInput[] {
  switch (sortField) {
    case 'device':
      return hardwareOrder(direction).device
    case 'soc':
      return [{ device: { soc: { name: direction } } }]
    default:
      return sharedOrder(sortField, direction)
  }
}

// Every order ends on id, so a page boundary never repeats or skips a report.
export function handheldReportOrderBy({
  sortField,
  sortDirection,
}: ReportSort = {}): Prisma.ListingOrderByWithRelationInput[] {
  const direction = sortDirection ?? Prisma.SortOrder.desc
  if (sortField === 'createdAt') return byDate(direction)
  return [...handheldOrder(sortField, direction), ...byDate(Prisma.SortOrder.desc)]
}

export function hardwareOrder(direction: Direction) {
  const brand = { brand: { name: direction } }
  const model = { modelName: direction }
  return {
    device: [{ device: brand }, { device: model }],
    cpu: [{ cpu: brand }, { cpu: model }],
    gpu: [{ gpu: brand }, { gpu: model }],
  }
}

function pcOrder(
  sortField: string | null | undefined,
  direction: Direction,
): Prisma.PcListingOrderByWithRelationInput[] {
  switch (sortField) {
    case 'cpu':
    case 'gpu':
      return hardwareOrder(direction)[sortField]
    case 'memorySize':
      return [{ memorySize: direction }]
    case 'os':
      return [{ os: direction }]
    default:
      return sharedOrder(sortField, direction)
  }
}

export function pcReportOrderBy({
  sortField,
  sortDirection,
}: ReportSort = {}): Prisma.PcListingOrderByWithRelationInput[] {
  const direction = sortDirection ?? Prisma.SortOrder.desc
  if (sortField === 'createdAt') return byDate(direction)
  return [...pcOrder(sortField, direction), ...byDate(Prisma.SortOrder.desc)]
}
