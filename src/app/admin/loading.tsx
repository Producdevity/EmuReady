import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export default function AdminLoading() {
  return (
    <div aria-busy="true" className="w-full">
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-6 h-9 w-52" />
      <ListSkeleton rows={8} />
    </div>
  )
}
