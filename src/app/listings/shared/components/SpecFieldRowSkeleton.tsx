import { Skeleton } from '@/components/ui/Skeleton'

export function SpecFieldRowSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="h-5 w-5 shrink-0 rounded" />
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-4 w-32" />
    </div>
  )
}
