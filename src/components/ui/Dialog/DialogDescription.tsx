'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function DialogDescription(props: ComponentProps<typeof DialogPrimitive.Description>) {
  const { className, ...rest } = props

  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...rest}
    />
  )
}
