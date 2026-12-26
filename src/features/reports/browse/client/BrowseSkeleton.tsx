import { type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

interface Props {
  title: string
  children: ReactNode
}

/** The page before its address can be read. */
export function BrowseSkeleton(props: Props) {
  return (
    <div
      aria-busy
      className="page-width grid grid-cols-1 items-start gap-6.5 pt-5 pb-16 desk:grid-cols-[20rem_minmax(0,1fr)] desk:pt-5.5 xl:grid-cols-[20.75rem_minmax(0,1fr)] xl:gap-9"
    >
      <div className="grid gap-4 pt-1.5 max-desk:hidden">
        <Skeleton className="h-11.5 rounded-track" />
        <Skeleton className="h-12 rounded-field" />
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-90 rounded-card" />
      </div>
      <div className="min-w-0 desk:pt-1.5">
        <Skeleton className="mb-4.5 h-11.5 rounded-track desk:hidden" />
        <h1 className="text-title desk:min-h-12.5 desk:leading-12.5">{props.title}</h1>
        <div className="mt-5.5">{props.children}</div>
      </div>
    </div>
  )
}
