import Link from 'next/link'
import { type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'

interface Props {
  href: string
  text: ReactNode
  children: ReactNode
}

export function RowTooltip(props: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link href={props.href} tabIndex={-1} prefetch={false} className="relative z-1">
          {props.children}
        </Link>
      </TooltipTrigger>
      <TooltipContent>{props.text}</TooltipContent>
    </Tooltip>
  )
}
