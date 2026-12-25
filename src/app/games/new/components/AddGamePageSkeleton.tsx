import { Skeleton } from '@/components/ui/Skeleton'

export function AddGamePageSkeleton() {
  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-7">
      <output className="sr-only">Loading</output>
      <Skeleton className="mb-5 h-9 w-44" />
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-11.5 rounded-track" />
        <Skeleton className="h-12 rounded-field" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  )
}
