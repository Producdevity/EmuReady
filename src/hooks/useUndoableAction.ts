import { useCallback, useEffect, useRef } from 'react'
import toast from '@/lib/toast'

const TOAST_ID = 'undoable-action'

interface UndoableAction {
  /** Says what happened, such as "Notification deleted". */
  message: string
  send: () => void
  /** Sends the same while the page is being closed. */
  sendOnLeave: () => void
  undo: () => void
}

/**
 * Sends an action only when its Undo button goes away. It is sent earlier when the next action
 * starts or the page is left.
 */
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
