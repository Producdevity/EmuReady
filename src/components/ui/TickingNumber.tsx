'use client'

import { type ReactNode, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  value: number
  children?: ReactNode
  className?: string
}

export function TickingNumber(props: Props) {
  const [shown, setShown] = useState({ value: props.value, change: 0 })
  if (shown.value !== props.value) {
    setShown({ value: props.value, change: Math.sign(props.value - shown.value) })
  }

  return (
    <span
      key={props.value}
      className={cn(
        'inline-block tabular-nums transition-[opacity,translate] duration-220 ease-out',
        shown.change > 0 && 'starting:translate-y-2.25 starting:opacity-0',
        shown.change < 0 && 'starting:-translate-y-2.25 starting:opacity-0',
        props.className,
      )}
    >
      {props.children ?? props.value}
    </span>
  )
}
