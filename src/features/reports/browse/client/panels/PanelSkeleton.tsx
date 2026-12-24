import { Skeleton } from '@/components/ui'

const ROWS = 9

export function PanelSkeleton() {
  return (
    <div aria-busy className="px-4 desk:px-5">
      <span className="sr-only">Loading</span>
      {Array.from({ length: ROWS }, (_, index) => (
        <div key={index} className="flex min-h-13 items-center gap-3">
          <Skeleton className="size-6" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="ml-auto h-6 w-2/5 rounded-full" />
        </div>
      ))}
    </div>
  )
}
