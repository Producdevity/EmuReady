import { ListSkeleton, Skeleton } from '@/components/ui'

export default function AdminLoading() {
  return (
    <div aria-busy="true" className="w-full">
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-6 h-9 w-52" />
      <ListSkeleton rows={8} />
    </div>
  )
}
