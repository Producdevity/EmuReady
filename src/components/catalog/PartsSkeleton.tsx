import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

/** The parts under the title of an emulator or a device while they load. */
export function PartsSkeleton() {
  return (
    <div aria-hidden className="space-y-11 desk:space-y-13">
      <div>
        <Skeleton className="mb-5 h-6 w-40" />
        <div className="grid grid-cols-3 large-text:grid-cols-2 gap-3.5 sm:grid-cols-4 desk:grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="aspect-3/4 rounded-cover max-sm:nth-[n+4]:hidden" />
          ))}
        </div>
      </div>
      <div>
        <Skeleton className="mb-5 h-6 w-56" />
        <ListSkeleton rows={5} hasCovers />
      </div>
    </div>
  )
}
