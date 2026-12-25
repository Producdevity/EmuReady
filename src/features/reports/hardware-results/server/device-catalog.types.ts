import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'

interface Linked {
  id: string
  name: string
  address: string
}

export interface CatalogGroup extends Linked {
  deviceCount: number
  reportCount: number
}

export interface CatalogChip extends CatalogGroup {
  maker: string
  architecture: string | null
  process: string | null
  graphics: string | null
  ratings: RatingCounts
}

export interface CatalogDevice extends Linked {
  modelName: string
  brand: CatalogGroup
  chip: CatalogChip | null
  ratings: RatingCounts
  reportCount: number
  searchText: string
}

/** Everything with the most reports first. */
export interface DeviceCatalog {
  devices: CatalogDevice[]
  brands: CatalogGroup[]
  chips: CatalogChip[]
}
