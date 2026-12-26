import { Skeleton } from '@/components/ui/Skeleton'

/** The page before its address or its results are there. */
export function EmulatorsSkeleton() {
  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-7">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3.5">
        <div className="mr-auto">
          <h1 className="text-title">Emulators</h1>
          <Skeleton className="mt-1.5 h-5 w-52" />
        </div>
        <Skeleton className="h-12 w-full rounded-field desk:w-105" />
      </div>
      <div className="mt-4 mb-4.5 flex flex-wrap gap-3 desk:mt-6 desk:mb-7">
        <Skeleton className="h-11.5 flex-[1_1_18rem] rounded-track desk:mr-auto desk:max-w-56" />
        <Skeleton className="h-11.5 flex-[1_1_18rem] rounded-track desk:max-w-72" />
      </div>
      <div className="grid grid-cols-1 items-start gap-x-7 gap-y-2 desk:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14.75rem_minmax(0,1fr)] xl:gap-x-10">
        <Skeleton className="h-11 rounded-control desk:h-120" />
        <div className="grid grid-cols-1 gap-4 pt-28 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-5">
          <Skeleton className="h-99 rounded-card" />
          <Skeleton className="h-95 rounded-list" />
        </div>
      </div>
    </div>
  )
}
