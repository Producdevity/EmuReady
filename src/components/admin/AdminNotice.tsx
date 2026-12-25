import { type LucideIcon, TriangleAlert } from 'lucide-react'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  icon?: LucideIcon
  tone?: 'default' | 'warning'
  action?: ReactNode
  children?: ReactNode
  className?: string
}

export function AdminNotice(props: Props) {
  const Icon = props.icon ?? TriangleAlert
  const isWarning = props.tone === 'warning'

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl px-5 py-4',
        isWarning ? 'bg-warning/12' : 'bg-well shadow-sunken',
        props.className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          'mt-0.5 size-5 shrink-0 self-start',
          isWarning ? 'text-warning' : 'text-soft',
        )}
      />
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className={cn('font-semibold', isWarning && 'text-warning')}>{props.title}</p>
        {props.children && (
          <div className={cn('text-sm', !isWarning && 'text-soft')}>{props.children}</div>
        )}
      </div>
      {props.action}
    </div>
  )
}
