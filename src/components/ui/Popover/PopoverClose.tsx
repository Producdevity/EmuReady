'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ComponentProps } from 'react'

export function PopoverClose(props: ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />
}
