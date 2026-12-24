'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { type ButtonVariant, buttonVariants } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

export function AlertDialogAction(
  props: ComponentProps<typeof AlertDialogPrimitive.Action> & { variant?: ButtonVariant },
) {
  const { className, variant, ...rest } = props

  return (
    <AlertDialogPrimitive.Action className={cn(buttonVariants({ variant }), className)} {...rest} />
  )
}
