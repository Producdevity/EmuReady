import { type KeyboardEvent, useState } from 'react'

const OPENING_KEYS = ['Enter', ' ', 'ArrowDown', 'ArrowUp']

interface Params {
  /** The text to start from when the picker opens without a typed character. */
  defaultSearch?: string
  onClose?: () => void
}

interface Opening {
  search: string
  isByKeyboard: boolean
}

export function usePickerState(params: Params) {
  const [opening, setOpening] = useState<Opening | null>(null)

  function open(typed: string, isByKeyboard: boolean) {
    setOpening({ search: typed || (params.defaultSearch ?? ''), isByKeyboard })
  }

  function openWithKey(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const isCharacter = event.key.length === 1 && event.key !== ' '
    if (!isCharacter && !OPENING_KEYS.includes(event.key)) return
    event.preventDefault()
    open(isCharacter ? event.key : '', true)
  }

  function close() {
    setOpening(null)
    params.onClose?.()
  }

  return {
    isOpen: opening !== null,
    isOpenedByKeyboard: opening?.isByKeyboard ?? false,
    initialSearch: opening?.search ?? '',
    triggerProps: { role: 'combobox', onKeyDown: openWithKey } as const,
    close,
    onOpenChange: (isOpen: boolean) => (isOpen ? open('', false) : close()),
  }
}
