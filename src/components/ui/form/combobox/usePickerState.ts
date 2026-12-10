import { useState } from 'react'

interface Params {
  /** The text to start from when the picker opens without a typed character. */
  defaultSearch?: string
  onClose?: () => void
}

export function usePickerState(params: Params) {
  const [initialSearch, setInitialSearch] = useState<string | null>(null)

  function openWith(search: string) {
    setInitialSearch(search || (params.defaultSearch ?? ''))
  }

  function close() {
    setInitialSearch(null)
    params.onClose?.()
  }

  return {
    isOpen: initialSearch !== null,
    initialSearch: initialSearch ?? '',
    openWith,
    close,
    onOpenChange: (open: boolean) => (open ? openWith('') : close()),
  }
}
