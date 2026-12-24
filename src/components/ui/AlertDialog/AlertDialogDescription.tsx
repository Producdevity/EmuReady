'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function AlertDialogDescription(
  props: ComponentProps<typeof AlertDialogPrimitive.Description>,
) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...rest}
    />
  )
}
