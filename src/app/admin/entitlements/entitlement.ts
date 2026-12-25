import { type BadgeVariant } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { EntitlementSource, EntitlementStatus } from '@orm'

export type Entitlement = RouterOutput['adminEntitlements']['list']['items'][number]

export const SOURCE_NAMES: Record<EntitlementSource, string> = {
  [EntitlementSource.PLAY]: 'Google Play',
  [EntitlementSource.PATREON]: 'Patreon',
  [EntitlementSource.MANUAL]: 'Added by EmuReady',
}

export const STATUSES: Record<EntitlementStatus, { label: string; variant: BadgeVariant }> = {
  [EntitlementStatus.ACTIVE]: { label: 'Active', variant: 'success' },
  [EntitlementStatus.REVOKED]: { label: 'Revoked', variant: 'default' },
}

/** The name in a sentence such as "Revoke the entitlement of tarn?". */
export const getUserName = (user: { name: string | null; email: string | null }) =>
  user.name ?? user.email ?? 'this user'
