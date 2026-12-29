import { AlertTriangle, Info, ShieldAlert, type LucideIcon } from 'lucide-react'
import { type Severity } from '@/schemas/common'
import { type BadgeState } from './Badge'

export const severityIconConfig: Record<Severity, { icon: LucideIcon; className: string }> = {
  high: { icon: ShieldAlert, className: 'text-danger' },
  medium: { icon: AlertTriangle, className: 'text-warning' },
  low: { icon: Info, className: 'text-soft' },
}

export const severityStates: Record<Severity, BadgeState> = {
  low: 'off',
  medium: 'waiting',
  high: 'bad',
}
