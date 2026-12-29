import { isPast } from 'date-fns'
import { type BadgeState } from '@/components/ui'
import { type UserBanStatus } from '@/schemas/userBan'
import { type RouterOutput } from '@/types/trpc'

export type UserBan = RouterOutput['userBans']['get']['bans'][number]
type BanState = Exclude<UserBanStatus, 'active'>

export const BAN_STATES: Record<BanState, { label: string; state: BadgeState }> = {
  permanent: { label: 'Permanent', state: 'bad' },
  temporary: { label: 'Temporary', state: 'waiting' },
  expired: { label: 'Expired', state: 'off' },
  lifted: { label: 'Lifted', state: 'off' },
}

export function getBanState(ban: Pick<UserBan, 'isActive' | 'expiresAt'>): BanState {
  if (!ban.isActive) return 'lifted'
  if (!ban.expiresAt) return 'permanent'
  return isPast(ban.expiresAt) ? 'expired' : 'temporary'
}
