import { type LucideIcon } from 'lucide-react'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface Props extends Omit<ComponentProps<'button'>, 'title' | 'type'> {
  icon: LucideIcon
  title: string
}

export function MarkdownToolbarButton(props: Props) {
  const { icon: Icon, className, children, ...rest } = props

  return (
    <button
      {...rest}
      type="button"
      aria-label={children ? undefined : rest.title}
      className={cn(
        'inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-xs text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200',
        className,
      )}
    >
      <Icon className="size-4" />
      {children}
    </button>
  )
}
