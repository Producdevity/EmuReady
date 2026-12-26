import { Badge, severityStates } from '@/components/ui'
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
  return <Badge state={severityStates[props.severity]}>{LABELS[props.severity]}</Badge>
}
