import { type BadgeState } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

export type AdminApiKey = RouterOutput['apiKeys']['adminList']['keys'][number]

export interface NewKey {
  id: string
  name: string
  plaintext: string
}

export const getKeyName = (key: Pick<AdminApiKey, 'name'>) => key.name ?? 'Unnamed key'

/** The only part of a key the server keeps in readable form. */
export const getKeyStart = (key: Pick<AdminApiKey, 'prefix'>) => `ERK.${key.prefix}…`

type KeyLimits = Pick<AdminApiKey, 'isSystemKey' | 'monthlyQuota' | 'weeklyQuota' | 'burstQuota'>

export const hasOwnLimits = (key: KeyLimits) =>
  !key.isSystemKey && Math.max(key.monthlyQuota, key.weeklyQuota, key.burstQuota) > 0

/** The server does not count or limit requests where the limit is 0. */
export const formatLimit = (limit: number) => (limit > 0 ? limit.toLocaleString('en') : 'No limit')

export const formatKeyLimit = (key: KeyLimits, limit: number) =>
  hasOwnLimits(key) ? formatLimit(limit) : 'Normal limit'

export function getKeyStatus(key: Pick<AdminApiKey, 'isSystemKey' | 'revokedAt' | 'expiresAt'>): {
  label: string
  state?: BadgeState
} {
  if (key.revokedAt) return { label: 'Revoked', state: 'off' }
  if (key.expiresAt && key.expiresAt < new Date()) return { label: 'Expired', state: 'waiting' }
  if (key.isSystemKey) return { label: 'System' }
  return { label: 'Active', state: 'good' }
}
