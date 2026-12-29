import { type OperationContext } from '@trpc/client'

/** For a request that has to arrive even when the page closes right after it. */
export const SENT_WHEN_PAGE_CLOSES = { context: { isSentWhenPageCloses: true } }

/** For the rows of a list, so they never wait for slower answers in the same batch. */
export const SENT_ALONE = { context: { isSentAlone: true } }

export function isSentAlone({ context }: { context: OperationContext }) {
  return context.isSentAlone === true
}

export function isSentWhenPageCloses({ context }: { context: OperationContext }) {
  return context.isSentWhenPageCloses === true
}
