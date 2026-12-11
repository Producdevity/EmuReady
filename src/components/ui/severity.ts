import { AlertTriangle, Info, ShieldAlert, type LucideIcon } from 'lucide-react'
import { type Severity } from '@/schemas/common'
import { type BadgeVariant } from './Badge'

export const severityIconConfig: Record<Severity, { icon: LucideIcon; className: string }> = {
  high: { icon: ShieldAlert, className: 'text-red-500 dark:text-red-400' },
  medium: { icon: AlertTriangle, className: 'text-orange-500 dark:text-orange-400' },
  low: { icon: Info, className: 'text-yellow-500 dark:text-yellow-400' },
}

export const severityBadgeVariant: Record<Severity, BadgeVariant> = {
  low: 'default',
  medium: 'warning',
  high: 'danger',
}
