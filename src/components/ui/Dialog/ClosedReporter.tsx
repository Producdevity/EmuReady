'use client'

import { useContext, useEffect } from 'react'
import { DialogClosingContext } from './dialogClosing'
import { useIsInsideDialog } from './insideDialog'

/** Unmounts together with the dialog, which is after its closing motion. */
export function ClosedReporter() {
  const onClosed = useContext(DialogClosingContext)
  const isNested = useIsInsideDialog()

  useEffect(() => {
    if (onClosed && !isNested) return onClosed
  }, [onClosed, isNested])

  return null
}
