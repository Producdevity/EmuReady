import { Skeleton } from './Skeleton'

export function PageSkeletonLoading() {
  return (
    <output className="page-width block py-10" aria-busy="true">
      <Skeleton className="mb-4 h-10 w-1/3" />
      <Skeleton className="mb-8 h-4 w-1/4" />
      <Skeleton className="h-32 rounded-card" />
    </output>
  )
}
