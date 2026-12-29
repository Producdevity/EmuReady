'use client'

import { type ReactElement, useCallback, useState } from 'react'
import { DialogClosingContext } from './dialogClosing'

interface Props {
  children: ReactElement | false | null | undefined
}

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
