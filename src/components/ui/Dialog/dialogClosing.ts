'use client'

import { createContext, useContext } from 'react'

/** Set while a `DialogPresence` closes its dialog: to call when the dialog has left the screen. */
export const DialogClosingContext = createContext<(() => void) | null>(null)

export function useIsDialogClosing() {
  return useContext(DialogClosingContext) !== null
}
