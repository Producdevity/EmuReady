import { isPast } from 'date-fns'
import { type BadgeVariant } from '@/components/ui'
import { type UserBanStatus } from '@/schemas/userBan'
import { type RouterOutput } from '@/types/trpc'

export type UserBan = RouterOutput['userBans']['get']['bans'][number]
type BanState = Exclude<UserBanStatus, 'active'>

export const BAN_STATES: Record<BanState, { label: string; variant: BadgeVariant }> = {
  permanent: { label: 'Permanent', variant: 'danger' },
  temporary: { label: 'Temporary', variant: 'warning' },
  expired: { label: 'Expired', variant: 'default' },
  lifted: { label: 'Lifted', variant: 'default' },
}

export function getBanState(ban: Pick<UserBan, 'isActive' | 'expiresAt'>): BanState {
  if (!ban.isActive) return 'lifted'
  if (!ban.expiresAt) return 'permanent'
  return isPast(ban.expiresAt) ? 'expired' : 'temporary'
}
