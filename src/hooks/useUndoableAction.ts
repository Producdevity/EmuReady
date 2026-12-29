import { useCallback, useEffect, useRef } from 'react'
import toast from '@/lib/toast'

const TOAST_ID = 'undoable-action'

interface UndoableAction {
  message: string
  send: () => void
  /** Sends the same while the page is being closed. */
  sendOnLeave: () => void
  undo: () => void
}

/** Also sent when the next action starts or the page is left, so it is never lost. */
export function useUndoableAction() {
  const pending = useRef<UndoableAction | null>(null)

  const sendPending = useCallback(() => {
    const action = pending.current
    pending.current = null
    action?.send()
  }, [])

  useEffect(() => {
    function sendOnLeave() {
      const action = pending.current
      pending.current = null
      action?.sendOnLeave()
    }

    window.addEventListener('pagehide', sendOnLeave)
    return () => {
      window.removeEventListener('pagehide', sendOnLeave)
      if (pending.current) toast.dismiss(TOAST_ID)
      sendPending()
    }
  }, [sendPending])

  return useCallback(
    (action: UndoableAction) => {
      sendPending()
      pending.current = action

      function sendUnlessUndone() {
        if (pending.current === action) sendPending()
      }

      toast.success(action.message, {
        id: TOAST_ID,
        onAutoClose: sendUnlessUndone,
        onDismiss: sendUnlessUndone,
        action: {
          label: 'Undo',
          onClick: () => {
            if (pending.current !== action) return
            pending.current = null
            action.undo()
          },
        },
      })
    },
    [sendPending],
  )
}
