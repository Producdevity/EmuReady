import { type LucideIcon } from 'lucide-react'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  detail?: ReactNode
  icon?: LucideIcon
  children?: ReactNode
  className?: string
}

export function EmptyState(props: Props) {
  const Icon = props.icon

  return (
    <div className={cn('flex flex-col items-center px-4 py-12 text-center', props.className)}>
      {Icon && <Icon aria-hidden className="mb-4 size-9 text-soft" strokeWidth={1.75} />}
      <p className="text-lg font-semibold text-balance">{props.title}</p>
      {props.detail && <p className="mt-1 max-w-md text-soft">{props.detail}</p>}
      {props.children && <div className="mt-5">{props.children}</div>}
    </div>
  )
}
