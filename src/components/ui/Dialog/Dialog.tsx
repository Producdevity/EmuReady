'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { type ComponentProps } from 'react'
import { useIsDialogClosing } from './dialogClosing'

export function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  const isClosing = useIsDialogClosing()

  return (
    <DialogPrimitive.Root data-slot="dialog" {...props} open={isClosing ? false : props.open} />
  )
}
