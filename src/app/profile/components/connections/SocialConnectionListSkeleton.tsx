import { Skeleton } from '@/components/ui'

interface Props {
  actionClassName: string
  showAction: boolean
  rows: number
}

export function SocialConnectionListSkeleton(props: Props) {
  return (
    <div className="space-y-1" aria-label="Loading social connections">
      {Array.from({ length: props.rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 py-3 px-2 rounded-lg">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Skeleton className="h-10 w-10 flex-shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-6 w-32" />
              <div className="flex items-center gap-2 mt-0.5">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            </div>
          </div>
          {props.showAction && (
            <Skeleton className={`${props.actionClassName} h-8 flex-shrink-0 rounded-md`} />
          )}
        </div>
      ))}
    </div>
  )
}
