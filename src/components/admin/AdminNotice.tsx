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

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-well px-5 py-4 shadow-sunken',
        props.className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          'size-5 shrink-0 self-start',
          props.tone === 'warning' ? 'text-warning' : 'text-soft',
        )}
      />
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="font-semibold">{props.title}</p>
        {props.children && <div className="text-sm text-soft">{props.children}</div>}
      </div>
      {props.action}
    </div>
  )
}
