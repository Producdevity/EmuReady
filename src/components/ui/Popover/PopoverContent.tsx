'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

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
          'bg-card-face text-ink data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-2xl p-4 shadow-modal outline-hidden',
          className,
        )}
        {...rest}
      />
    </PopoverPrimitive.Portal>
  )
}
