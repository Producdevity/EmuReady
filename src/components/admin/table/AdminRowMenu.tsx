import { type ReactNode } from 'react'
import { ActionMenu } from '@/components/ui'

interface Props {
  label: string
  items: ReactNode
}

export function AdminRowMenu(props: Props) {
  if (!props.items) return null

  return (
    <ActionMenu
      label={props.label}
      variant="ghost"
      className="size-10 rounded-button-sm pointer-coarse:size-11"
    >
      {props.items}
    </ActionMenu>
  )
}
