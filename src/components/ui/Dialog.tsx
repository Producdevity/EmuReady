'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { type ComponentProps, createContext, useContext, useRef } from 'react'
import { cn } from '@/lib/utils'
import { DialogArea } from './DialogArea'
import { useReturnFocus } from './useReturnFocus'

export const InsideDialogContext = createContext(false)

/** True inside a `DialogSurface`, where nested layers must be modal to receive pointer events. */
export function useIsInsideDialog() {
  return useContext(InsideDialogContext)
}

export function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

export function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

export function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

interface DialogSurfaceProps extends ComponentProps<typeof DialogPrimitive.Content> {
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
        className={cn(
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 motion-reduce:animate-none',
          overlayClassName,
        )}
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
            <InsideDialogContext value={true}>{children}</InsideDialogContext>
          </DialogPrimitive.Content>
        </DialogArea>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  )
}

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

export function DialogHeader(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 pr-8', className)}
      {...rest}
    />
  )
}

export function DialogFooter(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...rest}
    />
  )
}

export function DialogTitle(props: ComponentProps<typeof DialogPrimitive.Title>) {
  const { className, ...rest } = props

  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...rest}
    />
  )
}

export function DialogDescription(props: ComponentProps<typeof DialogPrimitive.Description>) {
  const { className, ...rest } = props

  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...rest}
    />
  )
}
