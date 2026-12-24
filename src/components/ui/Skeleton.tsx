import { cn } from '@/lib/utils'

interface Props {
  className?: string
}

export function Skeleton(props: Props) {
  return <div aria-hidden className={cn('animate-pulse rounded-sm bg-skeleton', props.className)} />
}
