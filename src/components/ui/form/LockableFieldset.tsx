import { type ComponentProps, useEffect, useRef } from 'react'

interface Props extends Omit<ComponentProps<'fieldset'>, 'disabled' | 'ref'> {
  isLocked?: boolean
}

/** Locks its fields, for example while they are saved. The browser takes the focus from a locked field, and unlocking gives it back. */
export function LockableFieldset({ isLocked = false, ...rest }: Props) {
  const ref = useRef<HTMLFieldSetElement>(null)
  const lastFocused = useRef<HTMLElement>(null)

  useEffect(() => {
    const fieldset = ref.current
    if (!fieldset) return
    const listeners = new AbortController()
    fieldset.addEventListener(
      'focusin',
      (event) => {
        lastFocused.current = event.target instanceof HTMLElement ? event.target : null
      },
      listeners,
    )
    fieldset.addEventListener(
      'focusout',
      () => {
        if (!fieldset.disabled) lastFocused.current = null
      },
      listeners,
    )
    return () => listeners.abort()
  }, [])

  useEffect(() => {
    const isFocusElsewhere = !document.activeElement?.contains(ref.current)
    if (!isLocked && !isFocusElsewhere) lastFocused.current?.focus({ preventScroll: true })
  }, [isLocked])

  return <fieldset {...rest} ref={ref} disabled={isLocked} />
}
