'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { popoverMotionClassName } from './popover-motion'

export function PopoverContent(props: ComponentProps<typeof PopoverPrimitive.Content>) {
  const { className, align, sideOffset, ...rest } = props

  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align ?? 'center'}
        sideOffset={sideOffset ?? 8}
        collisionPadding={12}
        className={cn(
          'z-50 w-72 rounded-2xl bg-card-face p-4 text-ink shadow-modal outline-hidden',
          popoverMotionClassName,
          className,
        )}
        {...rest}
      />
    </PopoverPrimitive.Portal>
  )
}
