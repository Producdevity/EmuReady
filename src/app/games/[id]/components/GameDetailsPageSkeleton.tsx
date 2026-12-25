import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function GameDetailsPageSkeleton() {
  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-7">
      <output className="sr-only">Loading game</output>
      <div className="mb-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4.5 gap-y-4 desk:items-start desk:gap-x-6">
        <Skeleton className="aspect-3/4 w-19 rounded-md desk:row-span-2 desk:w-36 desk:rounded-cover" />
        <div className="space-y-2.5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-119 rounded-card max-desk:col-span-2 desk:h-52.5" />
      </div>
      <div className="grid gap-x-9 gap-y-6 desk:grid-cols-[20.75rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <Skeleton className="h-11.5 rounded-track" />
          <Skeleton className="h-72 rounded-card" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-9 w-64" />
          <ListSkeleton rows={6} />
        </div>
      </div>
    </div>
  )
}
