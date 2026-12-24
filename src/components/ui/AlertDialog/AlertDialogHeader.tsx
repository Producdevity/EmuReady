'use client'

import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function AlertDialogHeader(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...rest}
    />
  )
}
