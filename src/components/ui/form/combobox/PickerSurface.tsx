'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import { X } from 'lucide-react'
import { type ReactElement, type ReactNode } from 'react'
import { useIsInsideDialog } from '@/components/ui/Dialog'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useVisibleViewport } from './useVisibleViewport'

const PHONE_QUERY = '(max-width: 639px), (max-height: 500px) and (pointer: coarse)'
const TOUCH_QUERY = '(pointer: coarse)'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  trigger: ReactElement
  /** Opens the touch keyboard right away, for lists that need a search first. */
  searchFirst: boolean
  children: ReactNode
}

/** Full screen on phones, attached to the field everywhere else. */
export function PickerSurface(props: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY)
  const isTouch = useMediaQuery(TOUCH_QUERY)
  const isInsideDialog = useIsInsideDialog()

  if (isPhone) {
    return (
      <DialogPrimitive.Root open={props.open} onOpenChange={props.onOpenChange}>
        <DialogPrimitive.Trigger asChild>{props.trigger}</DialogPrimitive.Trigger>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-white dark:bg-gray-900" />
          <PhoneScreen title={props.title} searchFirst={props.searchFirst} isTouch={isTouch}>
            {props.children}
          </PhoneScreen>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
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
          aria-label={props.title}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(event) => focusOnOpen(event, props.searchFirst || !isTouch)}
          className="z-[70] flex max-h-[min(var(--radix-popover-content-available-height),26rem)] w-(--radix-popover-trigger-width) min-w-64 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-900 shadow-lg outline-hidden dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
        >
          {props.children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

interface PhoneScreenProps {
  title: string
  searchFirst: boolean
  isTouch: boolean
  children: ReactNode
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

function PhoneScreen(props: PhoneScreenProps) {
  const viewport = useVisibleViewport()

  return (
    <DialogPrimitive.Content
      aria-describedby={undefined}
      onOpenAutoFocus={(event) => focusOnOpen(event, props.searchFirst || !props.isTouch)}
      style={{ height: viewport.height, top: viewport.top }}
      className="fixed inset-x-0 z-[70] flex flex-col bg-white pb-[env(safe-area-inset-bottom)] text-gray-900 outline-hidden dark:bg-gray-900 dark:text-gray-100"
    >
      <div className="flex items-center justify-between gap-2 py-1 pr-2 pl-4">
        <DialogPrimitive.Title className="truncate text-lg font-semibold">
          {props.title}
        </DialogPrimitive.Title>
        <DialogPrimitive.Close
          aria-label="Close"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:text-gray-400 dark:hover:bg-gray-800"
        >
          <X className="size-5" />
        </DialogPrimitive.Close>
      </div>
      {props.children}
    </DialogPrimitive.Content>
  )
}
