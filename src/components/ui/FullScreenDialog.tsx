'use client'

import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import { DialogClose, dialogCloseClassName, DialogSurface, DialogTitle } from './Dialog'

interface Props {
  title: string
  icon?: ReactNode
  onOpenAutoFocus?: (event: Event) => void
  children: ReactNode
}

/** Covers the whole screen above the touch keyboard. Place it inside a `Dialog`. */
export function FullScreenDialog(props: Props) {
  return (
    <DialogSurface
      aria-describedby={undefined}
      onOpenAutoFocus={props.onOpenAutoFocus}
      overlayClassName="bg-ground"
      areaClassName="p-0"
      className="flex size-full flex-col pb-[env(safe-area-inset-bottom)]"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 py-2 pr-2 pl-4">
        <DialogTitle className="flex min-w-0 items-center gap-2">
          {props.icon}
          <span className="truncate">{props.title}</span>
        </DialogTitle>
        <DialogClose aria-label="Close" className={dialogCloseClassName}>
          <X aria-hidden />
        </DialogClose>
      </header>
      {props.children}
    </DialogSurface>
  )
}
