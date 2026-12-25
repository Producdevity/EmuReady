'use client'

import { type LucideIcon } from 'lucide-react'
import { PopoverClose } from '@/components/ui/Popover'
import { cn } from '@/lib/utils'
import { actionMenuItemClassName } from './action-menu-item-class'

interface Props {
  icon: LucideIcon
  label: string
  onSelect: () => void
  isDanger?: boolean
  disabled?: boolean
}

export function ActionMenuItem(props: Props) {
  const Icon = props.icon

  return (
    <PopoverClose
      type="button"
      onClick={props.onSelect}
      disabled={props.disabled}
      className={cn(actionMenuItemClassName, props.isDanger && 'text-danger')}
    >
      <Icon aria-hidden className="size-4.5 shrink-0" />
      {props.label}
    </PopoverClose>
  )
}
