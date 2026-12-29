'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ReactElement, type ReactNode } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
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
  searchFirst?: boolean
  /** For a short list without a search: as large as its content, also on phones. */
  isShort?: boolean
  children: ReactNode
}

export function PickerSurface(props: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY)
  const isTouch = useMediaQuery(TOUCH_QUERY)
  const isInsideDialog = useIsInsideDialog()

  function handleOpenAutoFocus(event: Event) {
    if (props.isShort) focusList(event)
    else focusSearch(event, props.searchFirst || !isTouch)
  }

  if (isPhone) {
    const PhoneSurface = props.isShort ? BottomSheet : FullScreenDialog
    return (
      <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <DialogTrigger asChild>{props.trigger}</DialogTrigger>
        <PhoneSurface title={props.title} onOpenAutoFocus={handleOpenAutoFocus}>
          {props.children}
        </PhoneSurface>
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
          onOpenAutoFocus={handleOpenAutoFocus}
          className={cn(
            'flex max-h-[min(var(--radix-popover-content-available-height),26rem)] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl bg-card-face text-ink shadow-modal outline-hidden',
            props.isShort
              ? 'w-max min-w-(--radix-popover-trigger-width)'
              : 'min-h-[min(var(--kept-height,0px),var(--radix-popover-content-available-height),26rem)] w-(--radix-popover-trigger-width) min-w-64',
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

function focusList(event: Event) {
  event.preventDefault()
  if (!(event.currentTarget instanceof HTMLElement)) return
  event.currentTarget.querySelector<HTMLElement>('[role=listbox]')?.focus({ preventScroll: true })
}

/** Radix would select the search text, so the next key would replace what was typed. */
function focusSearch(event: Event, shouldSearch: boolean) {
  event.preventDefault()
  if (!(event.currentTarget instanceof HTMLElement)) return
  const input = shouldSearch ? event.currentTarget.querySelector('input') : null
  if (!input) return event.currentTarget.focus()
  input.focus()
  input.setSelectionRange(input.value.length, input.value.length)
}
