import { WIDE_QUERY } from '@/data/breakpoints'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { getServerAnswer } from '@/lib/trpc-client-errors'
import { groupBy } from '@/utils/array'
import { formatCountLabel } from '@/utils/text'
import { type ApprovalStatus } from '@orm'
import { getNotSentText, getStatusWord, type ReviewDecision } from './review-decision'

const UNDO_MS = 6000
const LEAVE_MS = 200
const UNDO_TOAST = 'undo-decision'
const NO_ANSWER = 'The server did not respond.'

export interface QueueEntry {
  id: string
  status: ApprovalStatus
}

export interface FailedDecision<TEntry> {
  entry: TEntry
  decision: ReviewDecision
  message: string
}

/** Decided, while the data of the page may still show it as waiting. */
interface DecidedEntry<TEntry> {
  entry: TEntry
  /** When the server had the decision. */
  sentAt: number | null
}

interface DecisionGroup<TEntry> {
  entries: readonly TEntry[]
  decision: ReviewDecision
}

interface DecisionState<TEntry> {
  decided: readonly DecidedEntry<TEntry>[]
  /** Decided entries whose rows are still closing. */
  leavingIds: readonly string[]
  failed: readonly FailedDecision<TEntry>[]
  /** The part of the last failed group that did reach the server. */
  reached: { count: number; status: ApprovalStatus } | null
}

/** What a page tells the queue about its entries. */
export interface QueueTasks<TEntry> {
  /** The word for one entry, for example "report". */
  noun: string
  getTitle: (entry: TEntry) => string
  /** What the server decides instead, for example "rejected, because its author is banned". */
  getOtherResult?: (entry: TEntry, decision: ReviewDecision) => string | undefined
  /** Resolves to a warning when the server decided something else for some entries. */
  send: (entries: readonly TEntry[], decision: ReviewDecision) => Promise<string | undefined>
  /** The status on the server, or null for an entry that no longer exists. */
  getStatus: (entry: TEntry) => Promise<ApprovalStatus | null>
  refresh: () => Promise<unknown>
  onUndo: (entries: readonly TEntry[]) => void
}

/**
 * Holds a decision back for a few seconds, so that it can be undone before the server tells the
 * user. The next decision and leaving the page send it right away. Lives longer than its page:
 * a decision that fails after the page was left is still there on the next visit.
 */
export class DecisionQueue<TEntry extends QueueEntry> {
  private state: DecisionState<TEntry> = {
    decided: [],
    leavingIds: [],
    failed: [],
    reached: null,
  }
  private readonly listeners = new Set<() => void>()
  private held: (DecisionGroup<TEntry> & { timer: number }) | null = null
  private tasks: QueueTasks<TEntry> | null = null
  private isPageOpen = false

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  readonly getState = () => this.state

  setTasks(tasks: QueueTasks<TEntry>) {
    this.tasks = tasks
  }

  /** Returns what to do when the page is left. */
  readonly openPage = () => {
    this.isPageOpen = true
    const sendWhenHidden = () => {
      if (document.visibilityState === 'hidden') this.sendHeld()
    }
    window.addEventListener('pagehide', this.sendHeld)
    // A phone can close a hidden page without another event.
    document.addEventListener('visibilitychange', sendWhenHidden)
    return () => {
      window.removeEventListener('pagehide', this.sendHeld)
      document.removeEventListener('visibilitychange', sendWhenHidden)
      this.isPageOpen = false
      this.sendHeld()
    }
  }

  readonly decide = (entries: readonly TEntry[], decision: ReviewDecision) => {
    const [first] = entries
    if (!first || !this.tasks) return
    this.sendHeld()

    const ids = entries.map((entry) => entry.id)
    this.markDecided(entries)
    this.change({ leavingIds: [...this.state.leavingIds, ...ids] })
    window.setTimeout(() => this.stopLeaving(ids), LEAVE_MS)

    this.held = { entries, decision, timer: window.setTimeout(this.sendHeld, UNDO_MS) }
    const isGroup = entries.length > 1
    const subject = isGroup
      ? formatCountLabel(this.tasks.noun, entries.length)
      : this.tasks.getTitle(first)
    const otherResult = isGroup ? undefined : this.tasks.getOtherResult?.(first, decision)
    const show = otherResult ? toast.warning : toast.success
    show(`${subject} ${otherResult ?? getStatusWord(decision.status)}`, {
      id: UNDO_TOAST,
      duration: Infinity,
      // On a phone the buttons for the next decision are at the bottom.
      position: window.matchMedia(WIDE_QUERY).matches ? undefined : 'top-center',
      action: { label: 'Undo', onClick: this.undo },
    })
  }

  readonly undo = () => {
    const held = this.takeHeld()
    if (!held) return
    this.returnToList(held.entries)
    this.stopLeaving(held.entries.map((entry) => entry.id))
    this.tasks?.onUndo(held.entries)
  }

  /** Without an entry it sends everything that failed. */
  readonly sendAgain = async (entryId?: string) => {
    const again = this.state.failed.filter((item) => !entryId || item.entry.id === entryId)
    const groups = groupBy(
      again,
      ({ decision }) => `${decision.status}:${decision.notes ?? ''}`,
    ).values()
    this.markDecided(again.map((item) => item.entry))
    for (const [first, ...others] of groups) {
      if (!first) continue
      await this.transmit({
        entries: [first, ...others].map((item) => item.entry),
        decision: first.decision,
      })
    }
  }

  readonly sendHeld = () => {
    const held = this.takeHeld()
    if (held) void this.transmit(held)
  }

  private takeHeld() {
    const { held } = this
    this.held = null
    if (!held) return null
    window.clearTimeout(held.timer)
    toast.dismiss(UNDO_TOAST)
    return held
  }

  private async transmit(group: DecisionGroup<TEntry>) {
    if (!this.tasks) return
    try {
      const warning = await this.tasks.send(group.entries, group.decision)
      if (warning) toast.warning(warning)
      this.markSent(group.entries)
    } catch (error) {
      await this.sortOutFailure(this.tasks, group, error)
    }
    await this.tasks.refresh()
    this.forgetSent(group.entries)
  }

  /** An error does not tell what arrived: the answer can get lost after the server had decided. */
  private async sortOutFailure(
    tasks: QueueTasks<TEntry>,
    { entries, decision }: DecisionGroup<TEntry>,
    error: unknown,
  ) {
    logger.error(getNotSentText(entries.map(() => decision)), error)
    const checked = await Promise.all(
      entries.map(async (entry) => ({
        entry,
        status: await tasks.getStatus(entry).catch(() => entry.status),
      })),
    )
    const waiting = checked.flatMap(({ entry, status }) => (status === entry.status ? entry : []))
    const reached = checked.filter(({ status }) => status === decision.status)
    const decidedByOthers = checked.filter(
      ({ entry, status }) => status !== entry.status && status !== decision.status,
    )
    this.markSent(checked.flatMap(({ entry, status }) => (status === entry.status ? [] : entry)))
    if (decidedByOthers.length > 0) {
      const [first, ...others] = decidedByOthers
      const answer = getServerAnswer(error)
      toast.warning(
        !first || others.length > 0
          ? `${formatCountLabel(tasks.noun, decidedByOthers.length)} were already decided.`
          : answer
            ? `${tasks.getTitle(first.entry)} was not ${getStatusWord(decision.status)}. ${answer}`
            : `${tasks.getTitle(first.entry)} was already ${first.status ? getStatusWord(first.status) : 'deleted'}.`,
      )
    }
    if (waiting.length === 0) return

    const message = getServerAnswer(error) ?? NO_ANSWER
    this.returnToList(waiting)
    this.change({
      failed: [...this.state.failed, ...waiting.map((entry) => ({ entry, decision, message }))],
      reached: reached.length > 0 ? { count: reached.length, status: decision.status } : null,
    })
    if (this.isPageOpen) return
    const text = getNotSentText(waiting.map(() => decision))
    const [only, ...others] = waiting
    toast.error(only && others.length === 0 ? `${text}: ${tasks.getTitle(only)}` : text, {
      duration: UNDO_MS,
    })
  }

  private change(change: Partial<DecisionState<TEntry>>) {
    this.state = { ...this.state, ...change }
    for (const listener of this.listeners) listener()
  }

  private markDecided(entries: readonly TEntry[]) {
    const failed = this.state.failed.filter((item) => !includesEntry(entries, item.entry))
    this.change({
      decided: [...this.state.decided, ...entries.map((entry) => ({ entry, sentAt: null }))],
      failed,
      ...(failed.length === 0 && { reached: null }),
    })
  }

  private markSent(entries: readonly TEntry[]) {
    const sentAt = Date.now()
    this.change({
      decided: this.state.decided.map((item) =>
        includesEntry(entries, item.entry) ? { ...item, sentAt } : item,
      ),
    })
  }

  private returnToList(entries: readonly TEntry[]) {
    this.change({
      decided: this.state.decided.filter((item) => !includesEntry(entries, item.entry)),
    })
  }

  /** The page now has data from after these decisions. */
  private forgetSent(entries: readonly TEntry[]) {
    this.change({
      decided: this.state.decided.filter(
        (item) => item.sentAt === null || !includesEntry(entries, item.entry),
      ),
    })
  }

  private stopLeaving(ids: readonly string[]) {
    this.change({ leavingIds: this.state.leavingIds.filter((id) => !ids.includes(id)) })
  }
}

function includesEntry(entries: readonly QueueEntry[], entry: QueueEntry) {
  return entries.some((other) => other.id === entry.id)
}

/** How many entries a number from the server still counts although they are decided. */
export function countDecidedSince<TEntry extends QueueEntry>(
  decided: readonly DecidedEntry<TEntry>[],
  updatedAt: number,
  isCounted: (entry: TEntry) => boolean,
) {
  return decided.filter(
    ({ entry, sentAt }) => (sentAt === null || sentAt >= updatedAt) && isCounted(entry),
  ).length
}
