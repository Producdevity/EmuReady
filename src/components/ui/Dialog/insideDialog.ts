'use client'

import { createContext, useContext } from 'react'

export const InsideDialogContext = createContext(false)

/** True inside a `DialogSurface`, where nested layers must be modal to receive pointer events. */
export function useIsInsideDialog() {
  return useContext(InsideDialogContext)
}
