'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { type ComponentProps } from 'react'

export function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}
