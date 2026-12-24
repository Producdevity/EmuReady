'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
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
        'bg-background data-[state=open]:animate-in data-[state=open]:zoom-in-95 relative grid max-h-full w-full max-w-lg gap-4 overflow-y-auto rounded-lg border p-6 shadow-lg duration-200 motion-reduce:animate-none',
        className,
      )}
      {...rest}
    >
      {children}
      {showCloseButton !== false && (
        <DialogPrimitive.Close
          data-slot="dialog-close"
          aria-label="Close"
          className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:text-gray-400 dark:hover:bg-gray-700"
        >
          <XIcon className="size-5" />
        </DialogPrimitive.Close>
      )}
    </DialogSurface>
  )
}
