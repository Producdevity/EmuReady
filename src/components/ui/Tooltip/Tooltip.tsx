'use client'

import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { type ComponentProps } from 'react'
import { TooltipProvider } from './TooltipProvider'

export function Tooltip(props: ComponentProps<typeof TooltipPrimitive.Root>) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot="tooltip" {...props} />
    </TooltipProvider>
  )
}
