import { useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'

/** Resolves to whether something changed. */
export function useEntitlementActions() {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const revokeEntitlement = api.adminEntitlements.revoke.useMutation()
  const restoreEntitlement = api.adminEntitlements.restore.useMutation()

  async function revoke(entitlementId: string, userName: string) {
    const confirmed = await confirm({
      title: `Revoke the entitlement of ${userName}?`,
      description: `${userName} can no longer download beta versions with it. You can restore it.`,
      confirmText: 'Revoke entitlement',
      cancelText: 'Keep entitlement',
      confirmVariant: 'danger',
    })
    if (!confirmed) return false
    const succeeded = await runWithToast(async () => {
      await revokeEntitlement.mutateAsync({ entitlementId })
      return 'Entitlement revoked'
    }, 'Failed to revoke the entitlement')
    await utils.adminEntitlements.invalidate()
    return succeeded
  }

  async function restore(entitlementId: string) {
    const succeeded = await runWithToast(async () => {
      await restoreEntitlement.mutateAsync({ entitlementId })
      return 'Entitlement restored'
    }, 'Failed to restore the entitlement')
    await utils.adminEntitlements.invalidate()
    return succeeded
  }

  return { revoke, restore }
}
