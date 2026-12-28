import { cn } from '@/lib/utils'

interface Props {
  className: string
}

export function Bar(props: Props) {
  return <div className={cn('bg-gray-200 dark:bg-gray-700', props.className)} />
}
