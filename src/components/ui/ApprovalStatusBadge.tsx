import { ApprovalStatus } from '@orm'
import { Badge, type BadgeState } from './Badge'

const STATUSES: Record<ApprovalStatus, { state: BadgeState; label: string }> = {
  [ApprovalStatus.APPROVED]: { state: 'good', label: 'Approved' },
  [ApprovalStatus.REJECTED]: { state: 'bad', label: 'Rejected' },
  [ApprovalStatus.PENDING]: { state: 'waiting', label: 'Under review' },
}

interface Props {
  status: ApprovalStatus
}

export function ApprovalStatusBadge(props: Props) {
  const { state, label } = STATUSES[props.status]
  return <Badge state={state}>{label}</Badge>
}
