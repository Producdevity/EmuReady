'use client'

import { createContext, useContext } from 'react'

export const DialogClosingContext = createContext<(() => void) | null>(null)

export function useIsDialogClosing() {
  return useContext(DialogClosingContext) !== null
}
