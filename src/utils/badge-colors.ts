import { ApprovalStatus, Role, TailwindColor } from '@orm'
import type { BadgeVariant } from '@/components/ui/Badge'

const tailwindColors = new Set<string>(Object.values(TailwindColor))

export function getBadgeColor(color: string): string {
  return tailwindColors.has(color) ? `var(--color-${color}-500)` : color
}

const approvalStatusVariantsMap: Record<ApprovalStatus, BadgeVariant> = {
  [ApprovalStatus.APPROVED]: 'success',
  [ApprovalStatus.PENDING]: 'warning',
  [ApprovalStatus.REJECTED]: 'danger',
}

export function getApprovalStatusVariant(status: ApprovalStatus | null) {
  return status ? (approvalStatusVariantsMap[status] ?? 'default') : 'default'
}

const roleVariantsMap: Record<Role, BadgeVariant> = {
  [Role.SUPER_ADMIN]: 'primary',
  [Role.ADMIN]: 'primary',
  [Role.DEVELOPER]: 'info',
  [Role.MODERATOR]: 'warning',
  [Role.AUTHOR]: 'success',
  [Role.USER]: 'default',
}

export function getRoleVariant(role?: Role): BadgeVariant {
  if (!role) return 'default'
  return roleVariantsMap[role] || 'default'
}

export function getSuccessRateBarColor(rate: number): string {
  if (rate >= 95) return 'bg-green-600'
  if (rate >= 85) return 'bg-green-500'
  if (rate >= 75) return 'bg-green-400'
  if (rate >= 65) return 'bg-lime-500'
  if (rate >= 55) return 'bg-yellow-400'
  if (rate >= 45) return 'bg-yellow-500'
  if (rate >= 35) return 'bg-orange-400'
  if (rate >= 25) return 'bg-orange-500'
  if (rate >= 15) return 'bg-red-400'
  if (rate >= 5) return 'bg-red-500'
  return 'bg-red-600'
}
