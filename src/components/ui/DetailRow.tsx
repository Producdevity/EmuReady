import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  label: ReactNode
  children: ReactNode
  className?: string
}

export function DetailRow(props: Props) {
  return (
    <div
      className={cn(
        'grid min-h-11.5 grid-cols-[fit-content(50%)_minmax(0,1fr)] items-center gap-x-5 px-4 py-2.5 desk:px-5 large-text:grid-cols-1',
        props.className,
      )}
    >
      <dt className="text-soft">{props.label}</dt>
      <dd className="text-right font-semibold wrap-anywhere large-text:text-left">
        {props.children}
      </dd>
    </div>
  )
}
