import { type RouterOutput } from '@/types/trpc'

type Scale = RouterOutput['performanceScales']['getWithCounts'][number]

/** A rating as an entry of the catalog, which knows its entries by text. */
export interface RatingEntry extends Omit<Scale, 'id'> {
  id: string
  scaleId: number
}

export function toRatingEntry(scale: Scale): RatingEntry {
  return { ...scale, id: String(scale.id), scaleId: scale.id }
}

export function countReports(rating: Pick<Scale, '_count'>) {
  return rating._count.listings + rating._count.pcListings
}
