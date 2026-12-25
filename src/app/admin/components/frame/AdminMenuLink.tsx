import { type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface Props {
  href: string
  label: string
  icon: LucideIcon
  count?: number
  isActive: boolean
  onNavigate?: () => void
}

export function AdminMenuLink(props: Props) {
  const Icon = props.icon

  return (
    <Link
      href={props.href}
      aria-current={props.isActive ? 'page' : undefined}
      onClick={props.onNavigate}
      className={cn(
        'flex min-h-11.5 items-center gap-3 rounded-xl px-3 font-medium desk:min-h-10 desk:gap-2.5 desk:text-[0.9375rem]',
        props.isActive ? 'bg-well text-accent shadow-sunken' : 'hover:bg-accent/5',
      )}
    >
      <Icon
        aria-hidden
        className={cn('size-4.5 shrink-0', !props.isActive && 'text-soft')}
        strokeWidth={1.9}
      />
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {Boolean(props.count) && (
        <span className="text-sm text-soft tabular-nums">
          {props.count?.toLocaleString('en')}
          <span className="sr-only"> waiting</span>
        </span>
      )}
    </Link>
  )
}
