'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { InsideDialogContext } from '@/components/ui/Dialog'
import { DialogArea } from '@/components/ui/DialogArea'
import { useReturnFocus } from '@/components/ui/useReturnFocus'
import { cn } from '@/lib/utils'

export function AlertDialogContent(props: ComponentProps<typeof AlertDialogPrimitive.Content>) {
  const { className, children, onOpenAutoFocus, onCloseAutoFocus, ...rest } = props
  const returnFocus = useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus })

  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay
        data-slot="alert-dialog-overlay"
        className="data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 motion-reduce:animate-none"
      >
        <DialogArea>
          <AlertDialogPrimitive.Content
            data-slot="alert-dialog-content"
            className={cn(
              'bg-background data-[state=open]:animate-in data-[state=open]:zoom-in-95 grid max-h-full w-full max-w-lg gap-4 overflow-y-auto overscroll-contain rounded-lg border p-6 shadow-lg duration-200 motion-reduce:animate-none',
              className,
            )}
            {...returnFocus}
            {...rest}
          >
            <InsideDialogContext value={true}>{children}</InsideDialogContext>
          </AlertDialogPrimitive.Content>
        </DialogArea>
      </AlertDialogPrimitive.Overlay>
    </AlertDialogPrimitive.Portal>
  )
}
