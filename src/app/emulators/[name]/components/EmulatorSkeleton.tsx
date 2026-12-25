import { CatalogPageSkeleton } from '@/components/catalog/CatalogPageSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function EmulatorSkeleton() {
  return (
    <CatalogPageSkeleton>
      <div className="flex items-center gap-4 desk:gap-6">
        <Skeleton className="size-19 rounded-list desk:size-26 desk:rounded-card" />
        <Skeleton className="h-10 w-48 desk:h-13" />
      </div>
    </CatalogPageSkeleton>
  )
}
