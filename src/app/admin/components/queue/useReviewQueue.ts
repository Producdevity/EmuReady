import { useEffect, useState, useSyncExternalStore } from 'react'
import { type AdminPagination } from '@/components/admin'
import { useOpenEntry } from '@/hooks/admin'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { type DecisionQueue, type QueueEntry, type QueueTasks } from './DecisionQueue'
import { getNotSentText, type ReviewDecision } from './review-decision'
import { usePendingCount } from './usePendingCount'
import { useShortcuts } from './useShortcuts'

const NO_REASONS: readonly string[] = []

interface Options<TEntry extends QueueEntry> extends Omit<QueueTasks<TEntry>, 'onUndo'> {
  queue: DecisionQueue<TEntry>
  entries: readonly TEntry[] | undefined
  pagination: AdminPagination | undefined
  /** When the entries were loaded. */
  dataUpdatedAt: number
  /** Without reasons a rejection does not ask for one. */
  reasons?: readonly string[]
  selection: {
    ids: readonly string[]
    toggle: (id: string, isSelected: boolean) => void
    set: (ids: string[]) => void
  }
  /** Whether several entries can be decided at once. */
  canSelect?: boolean
  onEdit?: (entry: TEntry) => void
  onPageChange: (page: number) => void
}

/** A list to decide on one by one: the decided entry leaves and the next one opens. */
export function useReviewQueue<TEntry extends QueueEntry>(options: Options<TEntry>) {
  const { queue, entries, pagination, selection, reasons = NO_REASONS, canSelect = true } = options
  const [rejecting, setRejecting] = useState<{ id: string; note: string } | null>(null)
  const state = useSyncExternalStore(queue.subscribe, queue.getState, queue.getState)
  const isDecided = (id: string) => state.decided.some((item) => item.entry.id === id)
  const waiting = entries?.filter((entry) => !isDecided(entry.id))
  const total = usePendingCount(
    queue,
    { count: pagination?.total, dataUpdatedAt: options.dataUpdatedAt },
    (entry) => entries?.some((other) => other.id === entry.id) ?? false,
  )
  const openEntry = useOpenEntry(waiting)
  const { current } = openEntry
  const isRejecting = Boolean(current) && rejecting?.id === current?.id
  const note = isRejecting ? (rejecting?.note ?? '') : ''
  const index = waiting?.findIndex((entry) => entry.id === current?.id) ?? -1
  const previous = waiting?.[index - 1]
  const next = waiting?.[index + 1]
  const rowsBefore = pagination ? (pagination.page - 1) * pagination.limit : 0

  useEffect(() => queue.openPage(), [queue])
  useEffect(() => {
    queue.setTasks({
      ...options,
      onUndo: (returned) => {
        const [first, ...others] = returned
        if (others.length > 0) selection.set(returned.map((entry) => entry.id))
        else if (first) openEntry.open(first.id)
      },
    })
  })

  function decide(decision: ReviewDecision) {
    if (!current) return
    setRejecting(null)
    if (selection.ids.includes(current.id)) selection.toggle(current.id, false)
    openEntry.openNextAfter(current.id)
    queue.decide([current], decision)
  }

  function decideSelected(decision: ReviewDecision) {
    const selected = waiting?.filter((entry) => selection.ids.includes(entry.id)) ?? []
    setRejecting(null)
    selection.set([])
    if (openEntry.openId !== null && selected.some((entry) => entry.id === openEntry.openId)) {
      openEntry.close()
    }
    queue.decide(selected, decision)
  }

  function loadNext() {
    queue.sendHeld()
    if (pagination && entries?.length === 0) options.onPageChange(Math.max(1, pagination.pages))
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
    z: queue.undo,
    ...(current && {
      a: approve,
      r: toggleReject,
      ...(canSelect && {
        x: () => selection.toggle(current.id, !selection.ids.includes(current.id)),
      }),
      e: options.onEdit && (() => options.onEdit?.(current)),
    }),
    ...(next && { j: () => openEntry.open(next.id) }),
    ...(previous && { k: () => openEntry.open(previous.id) }),
    ...(isRejecting &&
      Object.fromEntries(
        reasons.map((reason, place) => [String(place + 1), () => reject(reason)]),
      )),
  })

  const currentFailure = state.failed.find((item) => item.entry.id === current?.id)

  return {
    /** Everything the list shows: entries that wait, and decided ones until their row is closed. */
    rows: entries?.filter((entry) => !isDecided(entry.id) || state.leavingIds.includes(entry.id)),
    leavingIds: state.leavingIds,
    openEntry,
    decideSelected,
    /** Every entry of this page is decided, but the list goes on. */
    nextPage:
      waiting?.length === 0 && total
        ? {
            title: 'This page is done',
            detail: `${formatCountLabel(options.noun, total)} left.`,
            action: { label: `Load the next ${options.noun}s`, onClick: loadNext },
          }
        : undefined,
    steps: {
      text: `${rowsBefore + index + 1} of ${total?.toLocaleString('en') ?? '...'}`,
      onPrevious: previous && (() => openEntry.open(previous.id)),
      onNext: next && (() => openEntry.open(next.id)),
    },
    getProblem: (id: string) => {
      const failure = state.failed.find((item) => item.entry.id === id)
      return failure && getNotSentText([failure.decision])
    },
    failures: {
      failed: state.failed,
      reached: state.reached,
      onSendAgain: () => void queue.sendAgain(),
    },
    isCurrentFailed: currentFailure !== undefined,
    shortcuts,
    /** What the bar with the decision needs. */
    bar: {
      reasons,
      isRejecting,
      note,
      failedDecision: currentFailure?.decision,
      shortcuts,
      onSendAgain: () => void queue.sendAgain(current?.id),
      onNoteChange: (text: string) => {
        if (current) setRejecting({ id: current.id, note: text })
      },
      onApprove: approve,
      onToggleReject: toggleReject,
      onReject: reject,
    },
  }
}

type ReviewQueue<TEntry extends QueueEntry> = ReturnType<typeof useReviewQueue<TEntry>>
export type DecisionBarState = ReviewQueue<QueueEntry>['bar']
