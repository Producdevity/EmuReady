'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import {
  dialogOverlayClassName,
  dialogPanelClassName,
  InsideDialogContext,
} from '@/components/ui/Dialog'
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
        className={dialogOverlayClassName}
      >
        <DialogArea>
          <AlertDialogPrimitive.Content
            data-slot="alert-dialog-content"
            className={cn(
              dialogPanelClassName,
              'grid grid-cols-1 max-w-lg gap-5 overflow-y-auto overscroll-contain p-5 sm:p-6',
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
