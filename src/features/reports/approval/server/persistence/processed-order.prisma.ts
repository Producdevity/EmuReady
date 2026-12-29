import { type z } from 'zod'
import {
  type GetProcessedHandheldReportsSchema,
  type GetProcessedPcReportsSchema,
} from '@/features/reports/approval/shared/report-review-query.schemas'
import { hardwareOrder } from '@/features/reports/server/report-list-order'
import { Prisma } from '@orm/client'

type HandheldProcessedOrder = Pick<
  z.output<typeof GetProcessedHandheldReportsSchema>,
  'sortField' | 'sortDirection'
>
type PcProcessedOrder = Pick<
  z.output<typeof GetProcessedPcReportsSchema>,
  'sortField' | 'sortDirection'
>

export function handheldProcessedOrderBy({
  sortField,
  sortDirection,
}: HandheldProcessedOrder):
  Prisma.ListingOrderByWithRelationInput | Prisma.ListingOrderByWithRelationInput[] {
  const direction: Prisma.SortOrder = sortDirection ?? Prisma.SortOrder.desc
  switch (sortField) {
    case 'device':
      return hardwareOrder(direction)[sortField]
    default:
      return sharedProcessedOrderBy(sortField, direction)
  }
}

export function pcProcessedOrderBy({
  sortField,
  sortDirection,
}: PcProcessedOrder):
  Prisma.PcListingOrderByWithRelationInput | Prisma.PcListingOrderByWithRelationInput[] {
  const direction: Prisma.SortOrder = sortDirection ?? Prisma.SortOrder.desc
  switch (sortField) {
    case 'cpu':
    case 'gpu':
      return hardwareOrder(direction)[sortField]
    default:
      return sharedProcessedOrderBy(sortField, direction)
  }
}

type SharedSortField = Exclude<
  HandheldProcessedOrder['sortField'] | PcProcessedOrder['sortField'],
  'device' | 'cpu' | 'gpu'
>

function sharedProcessedOrderBy(sortField: SharedSortField, direction: Prisma.SortOrder) {
  switch (sortField) {
    case 'createdAt':
      return { createdAt: direction }
    case 'status':
      return { status: direction }
    case 'game.title':
      return { game: { title: direction } }
    case 'game.system.name':
      return { game: { system: { name: direction } } }
    case 'emulator.name':
      return { emulator: { name: direction } }
    case 'author.name':
      return { author: { name: direction } }
    case 'processedAt':
    case null:
    case undefined:
      return { processedAt: direction }
  }
}
