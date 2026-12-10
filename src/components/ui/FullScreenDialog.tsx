'use client'

import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import { DialogClose, DialogSurface, DialogTitle } from './Dialog'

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
      overlayClassName="bg-white dark:bg-gray-900"
      areaClassName="p-0"
      className="flex size-full flex-col pb-[env(safe-area-inset-bottom)] text-gray-900 dark:text-gray-100"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 py-1 pr-2 pl-4">
        <DialogTitle className="flex min-w-0 items-center gap-2 leading-normal">
          {props.icon}
          <span className="truncate">{props.title}</span>
        </DialogTitle>
        <DialogClose
          aria-label="Close"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:text-gray-400 dark:hover:bg-gray-800"
        >
          <X className="size-5" aria-hidden="true" />
        </DialogClose>
      </header>
      {props.children}
    </DialogSurface>
  )
}
