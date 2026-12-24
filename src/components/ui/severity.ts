import { AlertTriangle, Info, ShieldAlert, type LucideIcon } from 'lucide-react'
import { type Severity } from '@/schemas/common'
import { type BadgeVariant } from './Badge'

export const severityIconConfig: Record<Severity, { icon: LucideIcon; className: string }> = {
  high: { icon: ShieldAlert, className: 'text-danger' },
  medium: { icon: AlertTriangle, className: 'text-warning' },
  low: { icon: Info, className: 'text-soft' },
}

export const severityBadgeVariant: Record<Severity, BadgeVariant> = {
  low: 'default',
  medium: 'warning',
  high: 'danger',
}
