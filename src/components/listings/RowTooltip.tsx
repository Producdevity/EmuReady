import Link from 'next/link'
import { type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'

interface Props {
  /** The report of the row, so a click here opens it like a click beside it. */
  href: string
  text: ReactNode
  children: ReactNode
}

/** Explains a part of a row. It stands above the link that covers the row. */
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
