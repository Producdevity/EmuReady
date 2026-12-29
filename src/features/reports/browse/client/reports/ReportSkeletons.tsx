import { Skeleton } from '@/components/ui/Skeleton'

interface Props {
  rows?: number
}

export function ReportSkeletons(props: Props) {
  return (
    <div className="desk:pt-11">
      <div className="inset-lines rounded-list bg-surface">
        {Array.from({ length: props.rows ?? 10 }, (_, index) => (
          <div key={index} className="flex min-h-16.5 items-center gap-3.5 px-4 py-2.5 desk:px-5">
            <Skeleton className="h-11.25 w-8.5 rounded-tag" />
            <div className="flex-1">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="mt-2 h-3.5 w-2/5" />
            </div>
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}
