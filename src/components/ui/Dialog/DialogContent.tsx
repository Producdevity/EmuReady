'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { dialogCloseClassName, dialogPanelClassName } from './dialog-classes'
import { type DialogSurfaceProps, DialogSurface } from './DialogSurface'

export function DialogContent(
  props: DialogSurfaceProps & {
    showCloseButton?: boolean
  },
) {
  const { className, children, showCloseButton, ...rest } = props

  return (
    <DialogSurface
      className={cn(
        dialogPanelClassName,
        'relative grid grid-cols-1 max-w-lg gap-4 overflow-y-auto p-5 sm:p-6',
        className,
      )}
      {...rest}
    >
      {children}
      {showCloseButton !== false && (
        <DialogPrimitive.Close
          data-slot="dialog-close"
          aria-label="Close"
          className={cn(dialogCloseClassName, 'absolute top-3 right-3')}
        >
          <XIcon aria-hidden />
        </DialogPrimitive.Close>
      )}
    </DialogSurface>
  )
}
