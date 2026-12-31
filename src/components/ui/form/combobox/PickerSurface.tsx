'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Dialog, DialogTrigger, useIsInsideDialog } from '@/components/ui/Dialog'
import { FullScreenDialog } from '@/components/ui/FullScreenDialog'
import { keepHeight } from '@/components/ui/keepHeight'
import { popoverMotionClassName } from '@/components/ui/Popover/popover-motion'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

const PHONE_QUERY = '(max-width: 639px), (max-height: 500px) and (pointer: coarse)'
const TOUCH_QUERY = '(pointer: coarse)'
const EDGE_SPACE = 8

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  trigger: ReactElement
  /** Focuses the search on touch screens too, which opens the touch keyboard. */
  searchFirst?: boolean
  isShort?: boolean
  /** For options that load later: the list has its full height from the first frame. */
  isFullHeight?: boolean
  align?: 'start' | 'end'
  sideOffset?: number
  children: ReactNode
}

export function PickerSurface(props: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY)
  const isTouch = useMediaQuery(TOUCH_QUERY)
  const isInsideDialog = useIsInsideDialog()
  const [opening, setOpening] = useState({ isOpen: props.open, count: 0 })
  const isOpenRef = useRef(props.open)

  if (opening.isOpen !== props.open) {
    setOpening({ isOpen: props.open, count: opening.count + (props.open ? 1 : 0) })
  }

  useEffect(() => {
    isOpenRef.current = props.open
  }, [props.open])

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
          key={opening.count}
          aria-label={props.title}
          align={props.align ?? 'start'}
          sideOffset={props.sideOffset ?? 8}
          collisionPadding={{
            top: isInsideDialog ? EDGE_SPACE : getHeaderSpace(),
            right: EDGE_SPACE,
            bottom: EDGE_SPACE,
            left: EDGE_SPACE,
          }}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={(event) => {
            // Opened again while it was closing: the new list has the focus.
            if (isOpenRef.current) event.preventDefault()
          }}
          // Its height is the room a side needs: the search and four rows. The list itself can be higher.
          className={cn(
            'flex max-h-72 max-w-[calc(100vw-1rem)] flex-col outline-hidden data-[side=top]:justify-end',
            popoverMotionClassName,
            props.isShort
              ? 'w-max min-w-(--radix-popover-trigger-width)'
              : 'w-(--radix-popover-trigger-width) min-w-80',
            // On a page the list scrolls under the site header, together with its field.
            isInsideDialog ? 'z-50' : 'z-30',
          )}
        >
          <div
            ref={keepHeight}
            inert={!props.open}
            className={cn(
              'flex max-h-(--list-height) shrink-0 flex-col overflow-hidden rounded-2xl bg-card-face text-ink shadow-modal [--list-height:min(var(--radix-popover-content-available-height,100dvh),26rem)]',
              props.isFullHeight && 'h-(--list-height) min-h-[min(18rem,30dvh)]',
              !props.isShort &&
                !props.isFullHeight &&
                'min-h-[min(var(--kept-height,0px),var(--list-height))]',
            )}
          >
            {props.children}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/** The page's scroll padding is the room that the site header takes. */
function getHeaderSpace() {
  if (typeof document === 'undefined') return EDGE_SPACE
  const { scrollPaddingTop } = getComputedStyle(document.documentElement)
  return Number.parseFloat(scrollPaddingTop) || EDGE_SPACE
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
