'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ComponentProps } from 'react'

export function PopoverTrigger(props: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}
