import { type BadgeState } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { EntitlementSource, EntitlementStatus } from '@orm'

export type Entitlement = RouterOutput['adminEntitlements']['list']['items'][number]

export const SOURCE_NAMES: Record<EntitlementSource, string> = {
  [EntitlementSource.PLAY]: 'Google Play',
  [EntitlementSource.PATREON]: 'Patreon',
  [EntitlementSource.MANUAL]: 'Added by EmuReady',
}

export const STATUSES: Record<EntitlementStatus, { label: string; state: BadgeState }> = {
  [EntitlementStatus.ACTIVE]: { label: 'Active', state: 'good' },
  [EntitlementStatus.REVOKED]: { label: 'Revoked', state: 'off' },
}
