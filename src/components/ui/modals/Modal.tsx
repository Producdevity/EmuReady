'use client'

import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import {
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogDescription,
  dialogPanelClassName,
  DialogSurface,
  DialogTitle,
} from '@/components/ui/Dialog'
import { cn } from '@/lib/utils'

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '6xl': 'max-w-6xl',
}

interface Props {
  isOpen: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  size?: keyof typeof sizeClasses
  /** Keeps the modal open while its work is being saved. */
  isBusy?: boolean
  closeOnBackdropClick?: boolean
  closeOnEscape?: boolean
  children: ReactNode
}

export function Modal(props: Props) {
  const canClose = !props.isBusy

  return (
    <Dialog open={props.isOpen} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <DialogSurface
        // Focusing the modal itself reads out its title and keeps the touch keyboard closed.
        onOpenAutoFocus={focusDialog}
        closeOnBackdropClick={canClose && (props.closeOnBackdropClick ?? true)}
        closeOnEscape={canClose && (props.closeOnEscape ?? true)}
        {...(props.description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          dialogPanelClassName,
          'flex flex-col overflow-hidden',
          sizeClasses[props.size ?? 'md'],
        )}
      >
        <header className="flex shrink-0 items-center gap-3 border-b py-3 pr-3 pl-4 sm:pl-6">
          <div className="min-w-0 flex-1 py-1.5">
            <DialogTitle className="wrap-anywhere">{props.title}</DialogTitle>
            {props.description && (
              <DialogDescription className="mt-1">{props.description}</DialogDescription>
            )}
          </div>
          {canClose && (
            <DialogClose aria-label="Close dialog" className={dialogCloseClassName}>
              <X aria-hidden />
            </DialogClose>
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {props.children}
        </div>
      </DialogSurface>
    </Dialog>
  )
}

function focusDialog(event: Event) {
  event.preventDefault()
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
}
