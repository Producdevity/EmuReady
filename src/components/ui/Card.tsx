import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

interface Props extends PropsWithChildren {
  className?: string
}

export function Card(props: Props) {
  return (
    <div className={cn('rounded-card bg-card-face p-4 shadow-raised desk:p-6', props.className)}>
      {props.children}
    </div>
  )
}
