'use client'

import { type ReactElement, useCallback, useState } from 'react'
import { DialogClosingContext } from './dialogClosing'

interface Props {
  /** A dialog that is mounted only while it is open. */
  children: ReactElement | false | null | undefined
}

/** Keeps the dialog mounted while it closes, so it leaves with movement. */
export function DialogPresence(props: Props) {
  const dialog = props.children || null
  const [lastDialog, setLastDialog] = useState(dialog)
  if (dialog && dialog !== lastDialog) setLastDialog(dialog)
  const clear = useCallback(() => setLastDialog(null), [])

  return (
    <DialogClosingContext value={dialog ? null : clear}>
      {dialog ?? lastDialog}
    </DialogClosingContext>
  )
}
