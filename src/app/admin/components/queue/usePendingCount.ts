import { useSyncExternalStore } from 'react'
import { ApprovalStatus } from '@orm'
import { countDecidedSince, type DecisionQueue, type QueueEntry } from './DecisionQueue'

const isWaiting = (entry: QueueEntry) => entry.status === ApprovalStatus.PENDING

/** The number of waiting entries from the server, without those that were just decided. */
export function usePendingCount<TEntry extends QueueEntry>(
  queue: DecisionQueue<TEntry>,
  server: { count: number | undefined; dataUpdatedAt: number },
  isCounted: (entry: TEntry) => boolean = isWaiting,
) {
  const { decided } = useSyncExternalStore(queue.subscribe, queue.getState, queue.getState)
  if (server.count === undefined) return undefined
  return Math.max(0, server.count - countDecidedSince(decided, server.dataUpdatedAt, isCounted))
}
