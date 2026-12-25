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
      variant="secondary"
      aria-label={props.label}
      aria-current={props.isCurrent ? 'page' : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn(
        'min-w-11.5 px-2.5 tabular-nums aria-[current]:bg-well aria-[current]:bg-none aria-[current]:text-accent aria-[current]:shadow-sunken max-desk:min-w-9.5 max-desk:px-1.5',
        props.className,
      )}
    >
      {props.children}
    </Button>
  )
}
