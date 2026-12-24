import { type ReactNode } from 'react'
import { Button } from '@/components/ui'

interface Props {
  label: string
  isCurrent?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

export function PageButton(props: Props) {
  return (
    <Button
      variant="secondary"
      aria-label={props.label}
      aria-current={props.isCurrent ? 'page' : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
      className="min-w-11.5 px-2.5 tabular-nums aria-[current]:bg-well aria-[current]:bg-none aria-[current]:text-accent aria-[current]:shadow-sunken max-desk:min-w-11"
    >
      {props.children}
    </Button>
  )
}
