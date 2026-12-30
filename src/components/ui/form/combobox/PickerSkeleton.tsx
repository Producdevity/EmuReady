import { Skeleton } from '@/components/ui/Skeleton'

const NAME_WIDTHS = ['w-1/2', 'w-3/5', 'w-2/5', 'w-1/2', 'w-2/5', 'w-3/5']

export function PickerSkeleton() {
  return (
    <div aria-hidden className="p-1.5">
      {NAME_WIDTHS.map((width, index) => (
        <div key={index} className="flex h-13.5 flex-col justify-center gap-2 px-3">
          <Skeleton className={`h-3.5 ${width}`} />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  )
}
