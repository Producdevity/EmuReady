import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function FeedLoading() {
  return (
    <output aria-busy="true" className="page-width block pt-5 pb-16 desk:pt-7">
      <span className="sr-only">Loading activity</span>
      <div className="mx-auto max-w-210">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="mt-6 mb-7 h-12 rounded-track sm:w-72" />
        <ListSkeleton rows={6} hasCovers />
      </div>
    </output>
  )
}
