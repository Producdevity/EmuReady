import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { type RouterOutput } from '@/types/trpc'
import { DecisionQueue } from './DecisionQueue'
import { type ReviewedGame } from './reviewed-game'

type PendingHandheldReport = RouterOutput['listings']['getPending']['listings'][number]
type PendingPcReport = RouterOutput['pcListings']['getPending']['pcListings'][number]

function createQueues() {
  return {
    handheld: new DecisionQueue<PendingHandheldReport>(),
    pc: new DecisionQueue<PendingPcReport>(),
    games: new DecisionQueue<ReviewedGame>(),
  }
}

/** Every sign-in has its own query client, so nobody sees the decisions of another person. */
const queuesByClient = new WeakMap<QueryClient, ReturnType<typeof createQueues>>()

export function useDecisionQueues() {
  const client = useQueryClient()
  const existing = queuesByClient.get(client)
  if (existing) return existing
  const queues = createQueues()
  queuesByClient.set(client, queues)
  return queues
}
