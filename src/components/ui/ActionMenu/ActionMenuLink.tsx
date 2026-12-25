'use client'

import { type LucideIcon } from 'lucide-react'
import Link, { type LinkProps } from 'next/link'
import { PopoverClose } from '@/components/ui/Popover'
import { actionMenuItemClassName } from './action-menu-item-class'

interface Props {
  icon: LucideIcon
  label: string
  href: LinkProps['href']
  target?: '_blank'
}

export function ActionMenuLink(props: Props) {
  const Icon = props.icon

  return (
    <PopoverClose asChild>
      <Link href={props.href} target={props.target} className={actionMenuItemClassName}>
        <Icon aria-hidden className="size-4.5 shrink-0" />
        {props.label}
      </Link>
    </PopoverClose>
  )
}
