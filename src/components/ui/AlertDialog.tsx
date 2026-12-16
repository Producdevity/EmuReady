'use client'

import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { buttonVariants, type ButtonVariant } from './Button'
import { InsideDialogContext } from './Dialog'
import { DialogArea } from './DialogArea'
import { useReturnFocus } from './useReturnFocus'

function AlertDialog(props: ComponentProps<typeof AlertDialogPrimitive.Root>) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
}

function AlertDialogContent(props: ComponentProps<typeof AlertDialogPrimitive.Content>) {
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

function AlertDialogHeader(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...rest}
    />
  )
}

function AlertDialogFooter(props: ComponentProps<'div'>) {
  const { className, ...rest } = props

  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...rest}
    />
  )
}

function AlertDialogTitle(props: ComponentProps<typeof AlertDialogPrimitive.Title>) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn('text-lg font-semibold', className)}
      {...rest}
    />
  )
}

function AlertDialogDescription(props: ComponentProps<typeof AlertDialogPrimitive.Description>) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...rest}
    />
  )
}

function AlertDialogAction(
  props: ComponentProps<typeof AlertDialogPrimitive.Action> & { variant?: ButtonVariant },
) {
  const { className, variant, ...rest } = props

  return (
    <AlertDialogPrimitive.Action className={cn(buttonVariants({ variant }), className)} {...rest} />
  )
}

function AlertDialogCancel(props: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  const { className, ...rest } = props

  return (
    <AlertDialogPrimitive.Cancel
      className={cn(buttonVariants({ variant: 'outline' }), className)}
      {...rest}
    />
  )
}

export {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
}
