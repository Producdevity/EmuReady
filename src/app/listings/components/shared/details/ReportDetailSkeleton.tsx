import { Skeleton } from '@/components/ui/Skeleton'

export function ReportDetailSkeleton() {
  return (
    <div aria-busy="true" className="page-width pt-5 pb-16 desk:pt-7">
      <output className="sr-only">Loading...</output>
      <div className="grid gap-9 desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:gap-8">
        <div className="space-y-4">
          <div className="mb-5 flex items-center gap-4.5">
            <Skeleton className="aspect-3/4 w-19 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-36 rounded-card" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-44 rounded-card" />
          <Skeleton className="mt-10 h-8 w-52" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </div>
    </div>
  )
}
