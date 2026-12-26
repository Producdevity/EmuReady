import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function UserPageSkeleton() {
  return (
    <output
      aria-busy
      className="page-width grid grid-cols-1 gap-x-8 gap-y-7 pt-5 pb-16 desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:pt-7"
    >
      <span className="sr-only">Loading profile</span>
      <div className="space-y-4">
        <div className="flex items-center gap-4.5">
          <Skeleton className="size-21 rounded-full" />
          <Skeleton className="h-10 w-48" />
        </div>
        <Skeleton className="h-11.5 w-64 rounded-control" />
        <Skeleton className="h-60 rounded-card" />
        <Skeleton className="h-80 rounded-card" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-11.5 rounded-track" />
        <Skeleton className="h-11.5 rounded-control" />
        <ListSkeleton rows={8} hasCovers />
      </div>
    </output>
  )
}
