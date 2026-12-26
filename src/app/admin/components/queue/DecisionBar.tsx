import { Check, Keyboard, TriangleAlert, X } from 'lucide-react'
import { type ReactNode } from 'react'
import { ActionMenu, ActionMenuItem, Button } from '@/components/ui'
import { KeyHint } from '@/components/ui/KeyHint'
import { WIDE_QUERY } from '@/data/breakpoints'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { ApprovalStatus } from '@orm'
import { RejectReasons } from './RejectReasons'
import { getNotSentText } from './review-decision'
import { getShortcutsLabel } from './shortcuts-label'
import { type DecisionBarState } from './useReviewQueue'

interface Props {
  title: string
  status?: ApprovalStatus
  hasWarning?: boolean
  bar: DecisionBarState
  /** The items of the menu next to the decision. */
  children: ReactNode
}

const buttonClassName =
  'max-desk:flex-1 @max-[24rem]:flex-1 @max-[24rem]:px-3 @max-[24rem]:[&>svg]:hidden'
const keyClassName = '@max-[24rem]:hidden'

/** Stays in view while the entry scrolls: below the header, or at the bottom on a phone. */
export function DecisionBar(props: Props) {
  const { bar, status = ApprovalStatus.PENDING } = props
  const { failedDecision, shortcuts } = bar
  const isWide = useMediaQuery(WIDE_QUERY)

  return (
    <div
      className={cn(
        '@container sticky z-10 bg-card-face',
        'max-desk:bottom-3 max-desk:order-last max-desk:-mx-1.5 max-desk:mt-4 max-desk:-mb-1.5 max-desk:rounded-card max-desk:p-3 max-desk:shadow-floating',
        'desk:-top-4 desk:-mx-6 desk:mt-4 desk:border-y desk:border-line desk:px-6 desk:py-3',
      )}
    >
      {failedDecision && (
        <div className="mb-2 flex items-center gap-2.5 text-danger">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 text-sm font-semibold wrap-anywhere">
            {[`${getNotSentText([failedDecision])}.`, failedDecision.notes]
              .filter(Boolean)
              .join(' Reason: ')}
          </p>
          <Button variant="link" onClick={bar.onSendAgain} className="h-8 px-0 text-sm">
            Send again
          </Button>
        </div>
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
            {shortcuts.isOn && <KeyHint name="A" className={cn(keyClassName, 'bg-on-fill/20')} />}
          </Button>
        )}
        {status !== ApprovalStatus.REJECTED && (
          <Button
            variant="danger"
            icon={X}
            onClick={bar.onToggleReject}
            aria-keyshortcuts="R"
            aria-expanded={bar.reasons.length > 0 ? bar.isRejecting : undefined}
            className={cn(
              buttonClassName,
              bar.isRejecting && 'bg-well bg-none shadow-sunken hover:shadow-sunken',
            )}
          >
            Reject
            {shortcuts.isOn && <KeyHint name="R" className={keyClassName} />}
          </Button>
        )}
        <ActionMenu label={`More for ${props.title}`}>
          {props.children}
          {isWide && (
            <ActionMenuItem
              icon={Keyboard}
              label={getShortcutsLabel(shortcuts.isOn)}
              onSelect={shortcuts.toggle}
            />
          )}
        </ActionMenu>
      </div>
      {bar.isRejecting && (
        <RejectReasons
          reasons={bar.reasons}
          note={bar.note}
          hasKeys={shortcuts.isOn}
          onNoteChange={bar.onNoteChange}
          onReject={bar.onReject}
        />
      )}
    </div>
  )
}
