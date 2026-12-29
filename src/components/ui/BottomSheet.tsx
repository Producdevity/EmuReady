'use client'

import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { dialogPanelClassName, DialogSurface, DialogTitle } from './Dialog'

interface Props {
  title: string
  onOpenAutoFocus?: (event: Event) => void
  children: ReactNode
}

/** Stands at the bottom of a phone and is as high as its content. Place it inside a `Dialog`. */
export function BottomSheet(props: Props) {
  return (
    <DialogSurface
      aria-describedby={undefined}
      onOpenAutoFocus={props.onOpenAutoFocus}
      areaClassName="items-end p-0"
      className={cn(
        dialogPanelClassName,
        'flex max-h-[85%] flex-col rounded-b-none px-2.5 pt-5 pb-[max(0.625rem,env(safe-area-inset-bottom))]',
      )}
    >
      <DialogTitle className="shrink-0 px-4.5 pb-2">{props.title}</DialogTitle>
      {props.children}
    </DialogSurface>
  )
}
