import { CatalogPageSkeleton } from '@/components/catalog/CatalogPageSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function DeviceSkeleton() {
  return (
    <CatalogPageSkeleton>
      <Skeleton className="h-10 w-64 desk:h-13 desk:w-96" />
      <Skeleton className="mt-3 h-6 w-44" />
    </CatalogPageSkeleton>
  )
}
