import { Prisma } from '@orm/client'

type Direction = Prisma.SortOrder

type SharedOrder = Prisma.ListingOrderByWithRelationInput & Prisma.PcListingOrderByWithRelationInput

function sharedOrder(sortField: string | null | undefined, direction: Direction): SharedOrder[] {
  switch (sortField) {
    case 'game.title':
      return [{ game: { title: direction } }]
    case 'game.system.name':
      return [{ game: { system: { name: direction } } }]
    case 'emulator.name':
      return [{ emulator: { name: direction } }]
    case 'performance.rank':
      return [{ performance: { rank: direction } }]
    case 'author.name':
      return [{ author: { name: direction } }]
    case 'status':
      return [{ status: direction }]
    case 'successRate':
      return [{ successRate: direction }, { createdAt: Prisma.SortOrder.desc }]
    case 'votes':
      return [{ voteCount: direction }]
    case 'createdAt':
      return [{ createdAt: direction }]
    default:
      return []
  }
}

export function handheldReportOrderBy(
  sortField: string | null | undefined,
  sortDirection: Direction | null | undefined,
): Prisma.ListingOrderByWithRelationInput[] {
  const direction = sortDirection ?? Prisma.SortOrder.desc
  const order: Prisma.ListingOrderByWithRelationInput[] =
    sortField === 'device'
      ? [{ device: { brand: { name: direction } } }, { device: { modelName: direction } }]
      : sharedOrder(sortField, direction)
  return order.length > 0 ? order : [{ createdAt: Prisma.SortOrder.desc }]
}

export function pcReportOrderBy(
  sortField: string | null | undefined,
  sortDirection: Direction | null | undefined,
): Prisma.PcListingOrderByWithRelationInput[] {
  const direction = sortDirection ?? Prisma.SortOrder.desc
  let order: Prisma.PcListingOrderByWithRelationInput[]
  switch (sortField) {
    case 'cpu':
      order = [{ cpu: { modelName: direction } }]
      break
    case 'gpu':
      order = [{ gpu: { modelName: direction } }]
      break
    case 'memorySize':
      order = [{ memorySize: direction }]
      break
    default:
      order = sharedOrder(sortField, direction)
  }
  return order.length > 0 ? order : [{ createdAt: Prisma.SortOrder.desc }]
}
