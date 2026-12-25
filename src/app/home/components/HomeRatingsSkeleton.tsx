import { Skeleton } from '@/components/ui/Skeleton'

export function HomeRatingsSkeleton() {
  return (
    <div className="rounded-card bg-well p-4.5 shadow-sunken-deep desk:p-6">
      <Skeleton className="h-6 w-28" />
      <Skeleton className="mt-6 aspect-24/9 rounded-control" />
      <Skeleton className="mt-16 h-7 max-w-sm" />
    </div>
  )
}
