'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ReactElement, type ReactNode } from 'react'
import { Dialog, DialogTrigger, useIsInsideDialog } from '@/components/ui/Dialog'
import { FullScreenDialog } from '@/components/ui/FullScreenDialog'
import { keepHeight } from '@/components/ui/keepHeight'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

const PHONE_QUERY = '(max-width: 639px), (max-height: 500px) and (pointer: coarse)'
const TOUCH_QUERY = '(pointer: coarse)'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  trigger: ReactElement
  /** Focuses the search on touch screens too, which opens the touch keyboard. */
  searchFirst: boolean
  children: ReactNode
}

export function PickerSurface(props: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY)
  const isTouch = useMediaQuery(TOUCH_QUERY)
  const isInsideDialog = useIsInsideDialog()

  if (isPhone) {
    return (
      <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <DialogTrigger asChild>{props.trigger}</DialogTrigger>
        <FullScreenDialog
          title={props.title}
          onOpenAutoFocus={(event) => focusOnOpen(event, props.searchFirst || !isTouch)}
        >
          {props.children}
        </FullScreenDialog>
      </Dialog>
    )
  }

  return (
    // Touch screens keep scrolling after the finger lifts, so the page is locked while open.
    <PopoverPrimitive.Root
      open={props.open}
      onOpenChange={props.onOpenChange}
      modal={isTouch || isInsideDialog}
    >
      <PopoverPrimitive.Trigger asChild>{props.trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={keepHeight}
          aria-label={props.title}
          align="start"
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(event) => focusOnOpen(event, props.searchFirst || !isTouch)}
          className={cn(
            'flex max-h-[min(var(--radix-popover-content-available-height),26rem)] min-h-[min(var(--kept-height,0px),var(--radix-popover-content-available-height),26rem)] w-(--radix-popover-trigger-width) min-w-64 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl bg-card-face text-ink shadow-modal outline-hidden',
            // On a page the list scrolls under the site header, together with its field.
            isInsideDialog ? 'z-50' : 'z-30',
          )}
        >
          {props.children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/** Radix would select the search text, so the next key would replace what was typed. */
function focusOnOpen(event: Event, shouldSearch: boolean) {
  event.preventDefault()
  if (!(event.currentTarget instanceof HTMLElement)) return
  const input = shouldSearch ? event.currentTarget.querySelector('input') : null
  if (!input) return event.currentTarget.focus()
  input.focus()
  input.setSelectionRange(input.value.length, input.value.length)
}
