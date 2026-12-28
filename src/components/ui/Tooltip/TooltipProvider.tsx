'use client'

import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { type ComponentProps } from 'react'

export function TooltipProvider(props: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      {...props}
      delayDuration={props.delayDuration ?? 0}
    />
  )
}
