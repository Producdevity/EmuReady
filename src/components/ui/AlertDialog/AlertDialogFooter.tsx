'use client'

import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function AlertDialogFooter(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...rest}
    />
  )
}
