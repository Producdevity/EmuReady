import { Skeleton } from '@/components/ui'

interface Props {
  noun: string
}

export function TitleSkeleton(props: Props) {
  return (
    <span className="flex items-center gap-2.5">
      <Skeleton className="h-6 w-20" />
      {props.noun}
    </span>
  )
}
