import { Skeleton } from '@/components/ui'

export function HomeDeviceSkeleton() {
  return (
    <div className="rounded-card bg-well p-4.5 shadow-sunken-deep desk:p-7">
      <Skeleton className="mb-2 h-6 w-20" />
      <Skeleton className="h-11.5 rounded-field" />
      <Skeleton className="mt-5 h-14 max-w-sm" />
    </div>
  )
}
