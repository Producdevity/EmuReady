import { Check } from 'lucide-react'
import { LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { ApprovalStatus } from '@orm'

interface Props {
  status: ApprovalStatus
  createdAt: Date
}

const REVIEW_TEXTS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.PENDING]: 'A moderator checks the report',
  [ApprovalStatus.APPROVED]: 'The report is approved',
  [ApprovalStatus.REJECTED]: 'A moderator rejected the report',
}

export function ReportSteps(props: Props) {
  const isApproved = props.status === ApprovalStatus.APPROVED
  const steps = [
    {
      name: 'Submitted',
      detail: <LocalizedDate date={props.createdAt} format="timeAgo" />,
      isDone: true,
    },
    { name: 'Review', detail: REVIEW_TEXTS[props.status], isDone: isApproved },
    {
      name: 'Public',
      detail: isApproved ? 'Everyone can see it' : 'You get a notification',
      isDone: isApproved,
    },
  ]
  const current = steps.findIndex((step) => !step.isDone)

  return (
    <ol className="grid grid-cols-3 large-text:grid-cols-1 large-text:gap-y-5">
      {steps.map((step, index) => (
        <li
          key={step.name}
          aria-current={index === current ? 'step' : undefined}
          className="relative px-1 not-first:before:absolute not-first:before:top-4 not-first:before:right-1/2 not-first:before:h-0.5 not-first:before:w-full not-first:before:bg-line large-text:before:hidden"
        >
          <span
            aria-hidden
            className={cn(
              'relative mx-auto mb-2 grid size-8.5 place-items-center rounded-full text-sm font-semibold',
              step.isDone ? 'bg-fill text-on-fill' : 'bg-well text-soft shadow-sunken',
              index === current && 'text-accent ring-[2.5px] ring-accent',
            )}
          >
            {step.isDone ? <Check strokeWidth={3} className="size-4.5" /> : index + 1}
          </span>
          <p className="font-semibold">{step.name}</p>
          <p className="text-sm text-soft">{step.detail}</p>
        </li>
      ))}
    </ol>
  )
}
