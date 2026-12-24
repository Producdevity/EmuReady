'use client'

import { type LucideIcon } from 'lucide-react'
import { PopoverClose } from '@/components/ui/Popover'
import { cn } from '@/lib/utils'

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
      className={cn(
        'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left font-medium hover:bg-accent-soft disabled:cursor-not-allowed disabled:text-soft disabled:hover:bg-transparent',
        props.isDanger && 'text-danger',
      )}
    >
      <Icon aria-hidden className="size-4.5 shrink-0" />
      {props.label}
    </PopoverClose>
  )
}
