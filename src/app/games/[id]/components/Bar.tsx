import { cn } from '@/lib/utils'

export function Bar(props: { className: string }) {
  return <div className={cn('bg-gray-200 dark:bg-gray-700', props.className)} />
}
