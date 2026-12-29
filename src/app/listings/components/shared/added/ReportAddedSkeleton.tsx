import { Skeleton } from '@/components/ui/Skeleton'

export function ReportAddedSkeleton() {
  return (
    <div className="page-width py-5 desk:py-9">
      <Skeleton className="mx-auto h-120 max-w-205 rounded-card" />
    </div>
  )
}
