import { Skeleton } from '@/components/ui/Skeleton'

/** The page before its address or its devices are there. */
export function DevicesSkeleton() {
  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-7">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3.5">
        <div className="mr-auto">
          <h1 className="text-title">Devices</h1>
          <Skeleton className="mt-1.5 h-5 w-52" />
        </div>
        <Skeleton className="h-12 w-full rounded-field desk:w-105" />
      </div>
      <Skeleton className="mt-6 h-24 rounded-card" />
      <div className="mt-8 grid grid-cols-1 items-start gap-x-7 gap-y-5 desk:mt-10 desk:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14.75rem_minmax(0,1fr)] xl:gap-x-10">
        <div className="grid grid-cols-1 gap-3.5 sm:max-desk:grid-cols-2">
          <Skeleton className="h-11.5 rounded-track" />
          <Skeleton className="h-11.5 rounded-control desk:h-120" />
        </div>
        <div className="grid grid-cols-1 gap-3 pt-18 sm:grid-cols-2 desk:gap-4 xl:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <Skeleton key={index} className="h-36 rounded-list" />
          ))}
        </div>
      </div>
    </div>
  )
}
