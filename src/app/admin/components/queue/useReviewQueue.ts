import { useState } from 'react'
import { type AdminPagination } from '@/components/admin'
import { useOpenEntry } from '@/hooks/admin'
import { ApprovalStatus } from '@orm'
import { getDecisionName, type ReviewDecision } from './review-decision'
import { useDelayedDecisions } from './useDelayedDecisions'
import { useShortcuts } from './useShortcuts'

const NO_REASONS: readonly string[] = []

interface Options<TEntry> {
  entries: readonly TEntry[] | undefined
  pagination: AdminPagination | undefined
  getTitle: (entry: TEntry) => string
  send: (entry: TEntry, decision: ReviewDecision) => Promise<string | undefined>
  refresh: () => Promise<unknown>
  /** Without reasons a rejection does not ask for one. */
  reasons?: readonly string[]
  selection?: { ids: readonly string[]; toggle: (id: string, isSelected: boolean) => void }
  onEdit?: (entry: TEntry) => void
}

/** A list to decide on one by one: the decided entry leaves and the next one opens. */
export function useReviewQueue<TEntry extends { id: string }>(options: Options<TEntry>) {
  const { entries, pagination, selection, reasons = NO_REASONS } = options
  const [rejecting, setRejecting] = useState<{ id: string; note: string } | null>(null)
  const decisions = useDelayedDecisions<TEntry>({
    ...options,
    onUndo: (entry) => openEntry.open(entry.id),
  })
  const waiting = entries?.filter((entry) => !decisions.decidedIds.includes(entry.id))
  const openEntry = useOpenEntry(waiting)
  const { current } = openEntry
  const isRejecting = Boolean(current) && rejecting?.id === current?.id
  const note = isRejecting ? (rejecting?.note ?? '') : ''
  const index = waiting?.findIndex((entry) => entry.id === current?.id) ?? -1
  const previous = waiting?.[index - 1]
  const next = waiting?.[index + 1]
  const rowsBefore = pagination ? (pagination.page - 1) * pagination.limit : 0

  function decide(decision: ReviewDecision) {
    if (!current) return
    setRejecting(null)
    if (selection?.ids.includes(current.id)) selection.toggle(current.id, false)
    openEntry.openNextAfter(current.id)
    decisions.decide(current, decision)
  }

  const approve = () => decide({ status: ApprovalStatus.APPROVED })

  function reject(reason?: string) {
    const notes = [reason, note.trim()].filter(Boolean).join('. ')
    decide({ status: ApprovalStatus.REJECTED, ...(notes && { notes }) })
  }

  function toggleReject() {
    if (!current) return
    if (reasons.length === 0) reject()
    else setRejecting(isRejecting ? null : { id: current.id, note: '' })
  }

  const shortcuts = useShortcuts({
    z: decisions.undo,
    ...(current && {
      a: approve,
      r: toggleReject,
      x: selection && (() => selection.toggle(current.id, !selection.ids.includes(current.id))),
      e: options.onEdit && (() => options.onEdit?.(current)),
    }),
    ...(next && { j: () => openEntry.open(next.id) }),
    ...(previous && { k: () => openEntry.open(previous.id) }),
    ...(isRejecting &&
      Object.fromEntries(
        reasons.map((reason, place) => [String(place + 1), () => reject(reason)]),
      )),
  })

  return {
    /** Everything the list shows: entries that wait, and decided ones until their row is closed. */
    rows: entries?.filter(
      (entry) =>
        !decisions.decidedIds.includes(entry.id) || decisions.leavingIds.includes(entry.id),
    ),
    leavingIds: decisions.leavingIds,
    openEntry,
    steps: {
      text: `${rowsBefore + index + 1} of ${pagination?.total.toLocaleString('en') ?? '...'}`,
      onPrevious: previous && (() => openEntry.open(previous.id)),
      onNext: next && (() => openEntry.open(next.id)),
    },
    getProblem: (id: string) => {
      const failure = decisions.failed.find((item) => item.entry.id === id)
      return failure && `${getDecisionName(failure.decision)} not sent`
    },
    failures: {
      failed: decisions.failed,
      getTitle: options.getTitle,
      onSendAgain: () => void decisions.sendFailed(),
      onDismiss: decisions.dismissFailed,
    },
    shortcuts,
    /** What the bar with the decision needs. */
    bar: {
      reasons,
      isRejecting,
      note,
      failure: decisions.failed.find((item) => item.entry.id === current?.id),
      hasKeys: shortcuts.isOn,
      onNoteChange: (text: string) => {
        if (current) setRejecting({ id: current.id, note: text })
      },
      onApprove: approve,
      onToggleReject: toggleReject,
      onReject: reject,
    },
  }
}

export type ReviewQueue<TEntry extends { id: string }> = ReturnType<typeof useReviewQueue<TEntry>>
export type DecisionBarState = ReviewQueue<{ id: string }>['bar']
