import { TriangleAlert, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { getDecisionName } from './review-decision'
import { type FailedDecision } from './useDelayedDecisions'

interface Props<TEntry> {
  failed: readonly FailedDecision<TEntry>[]
  getTitle: (entry: TEntry) => string
  onSendAgain: () => void
  onDismiss: () => void
}

export function FailedDecisions<TEntry extends { id: string }>(props: Props<TEntry>) {
  const [first, ...others] = props.failed
  if (!first) return null

  const titles = props.failed.map((item) => props.getTitle(item.entry)).join(', ')

  return (
    <Card className="mb-4 flex flex-wrap items-center gap-3">
      <div role="alert" className="min-w-0 flex-[1_1_12rem]">
        <p className="flex items-center gap-2 font-semibold text-danger">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          {others.length === 0
            ? `${getDecisionName(first.decision)} not sent`
            : `${formatCountLabel('decision', props.failed.length)} not sent`}
        </p>
        <p className="mt-1 text-sm wrap-anywhere text-soft">{`${titles}. ${first.message}`}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={props.onSendAgain}>
        Send again
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon={X}
        aria-label="Close this message"
        title="Close this message"
        onClick={props.onDismiss}
      />
    </Card>
  )
}
