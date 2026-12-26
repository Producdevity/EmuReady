import { Badge, type BadgeState } from '@/components/ui'
import { ApprovalStatus, ReportStatus } from '@orm'

const STATUSES: Record<ApprovalStatus | ReportStatus, { label: string; state: BadgeState }> = {
  [ApprovalStatus.PENDING]: { label: 'Pending', state: 'waiting' },
  [ApprovalStatus.APPROVED]: { label: 'Approved', state: 'good' },
  [ApprovalStatus.REJECTED]: { label: 'Rejected', state: 'bad' },
  [ReportStatus.UNDER_REVIEW]: { label: 'In review', state: 'waiting' },
  [ReportStatus.RESOLVED]: { label: 'Resolved', state: 'good' },
  [ReportStatus.DISMISSED]: { label: 'Dismissed', state: 'off' },
}

interface Props {
  status: ApprovalStatus | ReportStatus
}

export function StatusBadge(props: Props) {
  const { label, state } = STATUSES[props.status]
  return <Badge state={state}>{label}</Badge>
}
