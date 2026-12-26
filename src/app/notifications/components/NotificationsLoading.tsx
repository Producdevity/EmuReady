import { ListSkeleton, Skeleton } from '@/components/ui'

export function NotificationsLoading() {
  return (
    <output aria-busy="true" className="page-width block pt-5 pb-16 desk:pt-7">
      <span className="sr-only">Loading notifications</span>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-3 h-4 w-24" />
      <div className="mt-6 grid grid-cols-1 items-start gap-5 desk:grid-cols-[20rem_minmax(0,1fr)] desk:gap-8">
        <Skeleton className="h-12 rounded-field desk:h-96 desk:rounded-card" />
        <ListSkeleton rows={6} />
      </div>
    </output>
  )
}
