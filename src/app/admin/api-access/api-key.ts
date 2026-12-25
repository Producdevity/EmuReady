import { type BadgeVariant } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

export type AdminApiKey = RouterOutput['apiKeys']['adminList']['keys'][number]

/** A key that was just made. Its text can be read only once. */
export interface NewKey {
  id: string
  name: string
  plaintext: string
}

export const getKeyName = (key: Pick<AdminApiKey, 'name'>) => key.name ?? 'Unnamed key'

/** The start of the key, which is all the server keeps in readable form. */
export const getKeyStart = (key: Pick<AdminApiKey, 'prefix'>) => `ERK.${key.prefix}…`

/** The server does not count or limit requests where the limit is 0. */
export const formatLimit = (limit: number) => (limit > 0 ? limit.toLocaleString('en') : 'No limit')

export function getKeyStatus(key: Pick<AdminApiKey, 'isSystemKey' | 'revokedAt' | 'expiresAt'>): {
  label: string
  variant: BadgeVariant
} {
  if (key.revokedAt) return { label: 'Revoked', variant: 'default' }
  if (key.expiresAt && key.expiresAt < new Date()) return { label: 'Expired', variant: 'warning' }
  if (key.isSystemKey) return { label: 'System', variant: 'primary' }
  return { label: 'Active', variant: 'success' }
}
