import { Skeleton } from '@/components/ui/Skeleton'

export function AddReportSkeleton() {
  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-7">
      <output className="sr-only">Loading</output>
      <Skeleton className="h-9 w-48" />
      <div className="mt-5 max-w-3xl space-y-4">
        <Skeleton className="h-11.5 rounded-track" />
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-44 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    </div>
  )
}
