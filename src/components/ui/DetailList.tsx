import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

interface Props extends PropsWithChildren {
  className?: string
}

export function DetailList(props: Props) {
  return (
    <dl className={cn('inset-lines rounded-card bg-card-face shadow-raised', props.className)}>
      {props.children}
    </dl>
  )
}
