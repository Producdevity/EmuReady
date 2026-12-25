import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { getDecisionName, getDecisionResult, type ReviewDecision } from './review-decision'

const UNDO_MS = 6000
const LEAVE_MS = 200
const UNDO_TOAST = 'undo-decision'

interface Decided<TEntry> {
  entry: TEntry
  decision: ReviewDecision
}

export interface FailedDecision<TEntry> extends Decided<TEntry> {
  message: string
}

interface Options<TEntry> {
  getTitle: (entry: TEntry) => string
  /** Resolves to a warning when the server decided something else. */
  send: (entry: TEntry, decision: ReviewDecision) => Promise<string | undefined>
  refresh: () => Promise<unknown>
  onUndo: (entry: TEntry) => void
}

/**
 * Holds a decision back for a few seconds, so that it can be undone before the server tells the
 * user. The next decision and leaving the page send it right away.
 */
export function useDelayedDecisions<TEntry extends { id: string }>(options: Options<TEntry>) {
  const waiting = useRef<(Decided<TEntry> & { timer: number }) | null>(null)
  const isMounted = useRef(true)
  const [decidedIds, setDecidedIds] = useState<readonly string[]>([])
  const [leavingIds, setLeavingIds] = useState<readonly string[]>([])
  const [failed, setFailed] = useState<readonly FailedDecision<TEntry>[]>([])
  const without = (id: string) => (ids: readonly string[]) => ids.filter((other) => other !== id)

  async function transmit({ entry, decision }: Decided<TEntry>) {
    const title = options.getTitle(entry)
    try {
      const warning = await options.send(entry, decision)
      if (warning) toast.warning(warning)
    } catch (error) {
      const message = getErrorMessage(error)
      logger.error(`${getDecisionName(decision)} not sent:`, error)
      if (isMounted.current) setFailed((current) => [...current, { entry, decision, message }])
      else toast.error(`${getDecisionName(decision)} not sent: ${title}. ${message}`)
    }
    await options.refresh()
    setDecidedIds(without(entry.id))
  }

  function takeWaiting() {
    const taken = waiting.current
    waiting.current = null
    if (!taken) return null
    window.clearTimeout(taken.timer)
    toast.dismiss(UNDO_TOAST)
    return taken
  }

  function sendWaiting() {
    const taken = takeWaiting()
    if (taken) void transmit(taken)
  }

  function undo() {
    const taken = takeWaiting()
    if (!taken) return
    setDecidedIds(without(taken.entry.id))
    setLeavingIds(without(taken.entry.id))
    options.onUndo(taken.entry)
  }

  function decide(entry: TEntry, decision: ReviewDecision) {
    sendWaiting()
    setFailed((current) => current.filter((item) => item.entry.id !== entry.id))
    setDecidedIds((ids) => [...ids, entry.id])
    setLeavingIds((ids) => [...ids, entry.id])
    window.setTimeout(() => setLeavingIds(without(entry.id)), LEAVE_MS)
    waiting.current = { entry, decision, timer: window.setTimeout(sendWaiting, UNDO_MS) }
    toast.success(`${options.getTitle(entry)} ${getDecisionResult(decision)}`, {
      id: UNDO_TOAST,
      duration: Infinity,
      // On a phone the buttons for the next decision are at the bottom.
      position: window.matchMedia(WIDE_QUERY).matches ? undefined : 'top-center',
      action: { label: 'Undo', onClick: undo },
    })
  }

  async function sendFailed() {
    const items = failed
    const ids = items.map((item) => item.entry.id)
    setFailed([])
    setDecidedIds((current) => [...current, ...ids])
    for (const item of items) await transmit(item)
  }

  const leave = useEffectEvent(sendWaiting)
  useEffect(() => {
    isMounted.current = true
    const onLeave = () => leave()
    window.addEventListener('beforeunload', onLeave)
    window.addEventListener('pagehide', onLeave)
    return () => {
      isMounted.current = false
      window.removeEventListener('beforeunload', onLeave)
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
  }, [])

  return {
    /** Entries with a decision that the list of the server does not show yet. */
    decidedIds,
    /** Decided entries that are still closing in the list. */
    leavingIds,
    failed,
    decide,
    undo,
    sendFailed,
    dismissFailed: () => setFailed([]),
  }
}
