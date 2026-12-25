import { type OperationContext } from '@trpc/client'

/** For a request that has to arrive even when the page closes right after it. */
export const SENT_WHEN_PAGE_CLOSES = { context: { isSentWhenPageCloses: true } }

export function isSentWhenPageCloses({ context }: { context: OperationContext }) {
  return context.isSentWhenPageCloses === true
}
