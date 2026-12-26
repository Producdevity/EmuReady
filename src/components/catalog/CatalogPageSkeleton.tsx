import { type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import { PartsSkeleton } from './PartsSkeleton'

interface Props {
  /** The place of the title. */
  children: ReactNode
}

/** The page of an emulator or a device before it is known. */
export function CatalogPageSkeleton(props: Props) {
  return (
    <div aria-busy className="page-width space-y-11 pt-5 pb-16 desk:space-y-13 desk:pt-7">
      <div className="grid grid-cols-1 items-center gap-x-9 gap-y-7 desk:grid-cols-[minmax(0,1fr)_28.75rem] xl:grid-cols-[minmax(0,1fr)_31.25rem] xl:gap-x-14">
        <div className="min-w-0">
          <Skeleton className="mb-4 h-5 w-24" />
          {props.children}
          <Skeleton className="mt-5 h-11.5 max-w-80 rounded-control" />
        </div>
        <Skeleton className="h-104 rounded-card" />
      </div>
      <PartsSkeleton />
    </div>
  )
}
