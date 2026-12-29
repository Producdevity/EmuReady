'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { buttonVariants } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

export function AlertDialogCancel(props: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Cancel
      className={cn(buttonVariants({ variant: 'secondary' }), className)}
      {...rest}
    />
  )
}
