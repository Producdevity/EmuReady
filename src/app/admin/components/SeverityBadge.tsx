import { Badge, severityBadgeVariant } from '@/components/ui'
import { type Severity } from '@/schemas/common'

const LABELS: Record<Severity, string> = {
  low: 'Low risk',
  medium: 'Medium risk',
  high: 'High risk',
}

interface Props {
  severity: Severity
}

export function SeverityBadge(props: Props) {
  return (
    <Badge variant={severityBadgeVariant[props.severity]} size="sm">
      {LABELS[props.severity]}
    </Badge>
  )
}
