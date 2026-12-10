import { useRef } from 'react'

type FocusHandler = (event: Event) => void

interface Options {
  onOpenAutoFocus?: FocusHandler
  onCloseAutoFocus?: FocusHandler
}

/** Radix only returns the focus to its own trigger, and most dialogs here open without one. */
export function useReturnFocus(options: Options) {
  const openerRef = useRef<Element>(null)

  return {
    onOpenAutoFocus: (event: Event) => {
      openerRef.current = document.activeElement
      options.onOpenAutoFocus?.(event)
    },
    onCloseAutoFocus: (event: Event) => {
      options.onCloseAutoFocus?.(event)
      const opener = openerRef.current
      // Safari does not focus a tapped button. Radix then falls back to its own trigger.
      if (event.defaultPrevented || !(opener instanceof HTMLElement) || opener === document.body)
        return
      event.preventDefault()
      opener.focus({ preventScroll: true })
    },
  }
}
