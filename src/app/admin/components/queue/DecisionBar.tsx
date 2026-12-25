import { Check, X } from 'lucide-react'
import { type ReactNode } from 'react'
import { ActionMenu, Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { ApprovalStatus } from '@orm'
import { KeyHint } from './KeyHint'
import { RejectReasons } from './RejectReasons'
import { getDecisionName } from './review-decision'
import { type DecisionBarState } from './useReviewQueue'

interface Props {
  title: string
  status?: ApprovalStatus
  hasWarning?: boolean
  bar: DecisionBarState
  /** The items of the menu next to the decision. */
  children: ReactNode
}

const buttonClassName = 'max-desk:flex-1 max-sm:px-3 max-sm:[&>svg]:hidden'

/** Stays in view while the entry scrolls: below the header, or at the bottom on a phone. */
export function DecisionBar(props: Props) {
  const { bar, status = ApprovalStatus.PENDING } = props

  return (
    <div
      className={cn(
        'sticky z-10 bg-card-face',
        'max-desk:bottom-3 max-desk:order-last max-desk:-mx-1.5 max-desk:mt-4 max-desk:-mb-1.5 max-desk:rounded-card max-desk:p-3 max-desk:shadow-floating',
        'desk:-top-4 desk:-mx-6 desk:mt-4 desk:border-y desk:border-line desk:px-6 desk:py-3',
      )}
    >
      {bar.failure && (
        <p className="mb-3 font-semibold text-danger">
          {[`${getDecisionName(bar.failure.decision)} not sent.`, bar.failure.decision.notes]
            .filter(Boolean)
            .join(' Reason: ')}
        </p>
      )}
      <div className="flex gap-2 sm:gap-3">
        {status !== ApprovalStatus.APPROVED && (
          <Button
            icon={Check}
            onClick={bar.onApprove}
            aria-keyshortcuts="A"
            className={buttonClassName}
          >
            {props.hasWarning ? 'Approve anyway' : 'Approve'}
            {bar.hasKeys && <KeyHint name="A" className="bg-on-fill/20" />}
          </Button>
        )}
        {status !== ApprovalStatus.REJECTED && (
          <Button
            variant="danger"
            icon={X}
            onClick={bar.onToggleReject}
            aria-keyshortcuts="R"
            aria-expanded={bar.reasons.length > 0 ? bar.isRejecting : undefined}
            className={cn(buttonClassName, bar.isRejecting && 'bg-well bg-none shadow-sunken')}
          >
            Reject
            {bar.hasKeys && <KeyHint name="R" />}
          </Button>
        )}
        <ActionMenu label={`More for ${props.title}`}>{props.children}</ActionMenu>
      </div>
      {bar.isRejecting && (
        <RejectReasons
          reasons={bar.reasons}
          note={bar.note}
          hasKeys={bar.hasKeys}
          onNoteChange={bar.onNoteChange}
          onReject={bar.onReject}
        />
      )}
    </div>
  )
}
