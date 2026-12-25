import { Badge, type BadgeVariant } from '@/components/ui'
import { ApprovalStatus, ReportStatus } from '@orm'

const STATUSES: Record<ApprovalStatus | ReportStatus, { label: string; variant: BadgeVariant }> = {
  [ApprovalStatus.PENDING]: { label: 'Pending', variant: 'warning' },
  [ApprovalStatus.APPROVED]: { label: 'Approved', variant: 'success' },
  [ApprovalStatus.REJECTED]: { label: 'Rejected', variant: 'danger' },
  [ReportStatus.UNDER_REVIEW]: { label: 'In review', variant: 'primary' },
  [ReportStatus.RESOLVED]: { label: 'Resolved', variant: 'success' },
  [ReportStatus.DISMISSED]: { label: 'Dismissed', variant: 'default' },
}

interface Props {
  status: ApprovalStatus | ReportStatus
}

export function StatusBadge(props: Props) {
  const { label, variant } = STATUSES[props.status]
  return <Badge variant={variant}>{label}</Badge>
}
