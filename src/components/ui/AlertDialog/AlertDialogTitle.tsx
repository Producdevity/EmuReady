'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function AlertDialogTitle(props: ComponentProps<typeof AlertDialogPrimitive.Title>) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn('text-lg font-semibold', className)}
      {...rest}
    />
  )
}
