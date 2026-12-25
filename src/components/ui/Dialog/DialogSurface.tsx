'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { type ComponentProps, useRef } from 'react'
import { DialogArea } from '@/components/ui/DialogArea'
import { useReturnFocus } from '@/components/ui/useReturnFocus'
import { cn } from '@/lib/utils'
import { ClosedReporter } from './ClosedReporter'
import { dialogOverlayClassName } from './dialog-classes'
import { InsideDialogContext } from './insideDialog'

export interface DialogSurfaceProps extends ComponentProps<typeof DialogPrimitive.Content> {
  closeOnBackdropClick?: boolean
  closeOnEscape?: boolean
  overlayClassName?: string
  areaClassName?: string
}

/** The base of every dialog. It only closes on its own backdrop, never on a toast or a banner. */
export function DialogSurface(props: DialogSurfaceProps) {
  const {
    closeOnBackdropClick,
    closeOnEscape,
    overlayClassName,
    areaClassName,
    className,
    children,
    onOpenAutoFocus,
    onCloseAutoFocus,
    ...rest
  } = props
  const backdropRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const returnFocus = useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus })

  function handleInteractOutside(event: Event) {
    const isBackdrop = event.target === backdropRef.current || event.target === areaRef.current
    if (closeOnBackdropClick === false || !isBackdrop) event.preventDefault()
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        ref={backdropRef}
        data-slot="dialog-overlay"
        className={cn(dialogOverlayClassName, overlayClassName)}
      >
        <DialogArea ref={areaRef} className={areaClassName}>
          <DialogPrimitive.Content
            data-slot="dialog-content"
            className={cn('outline-hidden', className)}
            onInteractOutside={handleInteractOutside}
            onEscapeKeyDown={(event) => {
              if (closeOnEscape === false) event.preventDefault()
            }}
            {...returnFocus}
            {...rest}
          >
            <ClosedReporter />
            <InsideDialogContext value={true}>{children}</InsideDialogContext>
          </DialogPrimitive.Content>
        </DialogArea>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  )
}
