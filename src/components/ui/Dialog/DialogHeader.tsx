'use client'

import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function DialogHeader(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 pr-8', className)}
      {...rest}
    />
  )
}
