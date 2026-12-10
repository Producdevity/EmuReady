import { useState } from 'react'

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

  function close() {
    setOpening(null)
    params.onClose?.()
  }

  return {
    isOpen: opening !== null,
    isOpenedByKeyboard: opening?.isByKeyboard ?? false,
    initialSearch: opening?.search ?? '',
    openWithKey: (typed: string) => open(typed, true),
    close,
    onOpenChange: (isOpen: boolean) => (isOpen ? open('', false) : close()),
  }
}
