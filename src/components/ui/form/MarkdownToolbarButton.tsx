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
        'inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-xs font-medium text-soft transition-colors hover:bg-accent-soft hover:text-ink focus-visible:-outline-offset-3 disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11',
        className,
      )}
    >
      <Icon className="size-4" />
      {children}
    </button>
  )
}
