import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

interface Props {
  title: string
}

export function CatalogSkeleton(props: Props) {
  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <h1 className="mb-6 text-title">{props.title}</h1>
      <div className="grid gap-8 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-6">
          <Skeleton className="h-11.5 rounded-field" />
          <ListSkeleton rows={10} />
        </div>
        <Skeleton className="h-120 rounded-card max-desk:hidden" />
      </div>
    </div>
  )
}
