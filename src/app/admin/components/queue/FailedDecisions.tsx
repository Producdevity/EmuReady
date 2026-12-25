import { TriangleAlert } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { type ApprovalStatus } from '@orm'
import { type FailedDecision } from './DecisionQueue'
import { getNotSentText, getStatusWord } from './review-decision'

interface Props<TEntry> {
  failed: readonly FailedDecision<TEntry>[]
  /** The part of the same group that did arrive. */
  reached: { count: number; status: ApprovalStatus } | null
  noun: string
  getTitle: (entry: TEntry) => string
  onSendAgain: () => void
  className?: string
}

/** Stays until the entries are sent or decided again. */
export function FailedDecisions<TEntry>(props: Props<TEntry>) {
  const { failed, reached, noun } = props
  const [first, ...others] = failed
  if (!first) return null

  const isOne = others.length === 0
  const sentences = [
    isOne
      ? `${props.getTitle(first.entry)} is in the list again.`
      : `The ${failed.length} ${noun}s are in the list again.`,
    first.message,
    reached &&
      `${formatCountLabel(`other ${noun}`, reached.count)} ${reached.count === 1 ? 'was' : 'were'} ${getStatusWord(reached.status)}.`,
  ]

  return (
    <Card
      className={cn(
        'mb-4 flex flex-wrap items-center gap-3 duration-220 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2',
        props.className,
      )}
    >
      <div role="alert" className="min-w-0 flex-[1_1_12rem]">
        <p className="flex items-center gap-2 font-semibold text-danger">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          {getNotSentText(failed.map((item) => item.decision))}
        </p>
        <p className="mt-1 text-sm wrap-anywhere text-soft">
          {sentences.filter(Boolean).join(' ')}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={props.onSendAgain} className="max-sm:w-full">
        {isOne ? 'Send again' : `Send ${failed.length} again`}
      </Button>
    </Card>
  )
}
