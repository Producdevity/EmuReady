import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

interface Props {
  label: string
  isCurrent?: boolean
  disabled?: boolean
  onClick: () => void
  className?: string
  children: ReactNode
}

export function PaginationButton(props: Props) {
  return (
    <Button
      variant={props.isCurrent ? 'primary' : 'secondary'}
      size="sm"
      aria-label={props.label}
      aria-current={props.isCurrent ? 'page' : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn('min-w-10 px-2.5 tabular-nums', props.className)}
    >
      {props.children}
    </Button>
  )
}
