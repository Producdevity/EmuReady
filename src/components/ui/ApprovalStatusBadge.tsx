import { CheckCircle, Clock, XCircle, type LucideIcon } from 'lucide-react'
import { getApprovalStatusVariant } from '@/utils/badge-colors'
import { ApprovalStatus } from '@orm'
import { Badge } from './Badge'
import { Tooltip } from './Tooltip/Tooltip'
import { TooltipContent } from './Tooltip/TooltipContent'
import { TooltipTrigger } from './Tooltip/TooltipTrigger'

const statuses: Record<ApprovalStatus, { icon: LucideIcon; label: string }> = {
  [ApprovalStatus.APPROVED]: { icon: CheckCircle, label: 'Approved' },
  [ApprovalStatus.REJECTED]: { icon: XCircle, label: 'Rejected' },
  [ApprovalStatus.PENDING]: { icon: Clock, label: 'Under Review' },
}

interface Props {
  status: ApprovalStatus
  showText?: boolean
  className?: string
}

export function ApprovalStatusBadge(props: Props) {
  const { icon: Icon, label } = statuses[props.status]
  const badge = (
    <Badge
      pill
      variant={getApprovalStatusVariant(props.status)}
      size={props.showText ? 'sm' : 'md'}
      className={props.className}
    >
      <Icon aria-hidden className={props.showText ? 'mr-1 size-3.5' : 'size-4'} />
      <span className={props.showText ? undefined : 'sr-only'}>{label}</span>
    </Badge>
  )

  if (props.showText) return badge

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="relative inline-flex">{badge}</span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
