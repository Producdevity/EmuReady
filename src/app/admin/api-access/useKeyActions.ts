import { useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'
import { type AdminApiKey, getKeyName, type NewKey } from './api-key'

type Key = Pick<AdminApiKey, 'id' | 'name'>

/** The server lets people change their own keys, and an admin the keys of everyone. */
export function useKeyActions(onNewKey: (key: NewKey) => void) {
  const confirm = useConfirmDialog()
  const utils = api.useUtils()
  const rotateKey = api.apiKeys.rotate.useMutation()
  const revokeKey = api.apiKeys.revoke.useMutation()

  async function replace(key: Key) {
    const name = getKeyName(key)
    const confirmed = await confirm({
      title: `Replace the key ${name}?`,
      description: 'The current key stops working immediately. The new key is shown once.',
      confirmText: 'Replace key',
      cancelText: 'Keep key',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      const result = await rotateKey.mutateAsync({ id: key.id })
      onNewKey({ id: result.apiKey.id, name, plaintext: result.plaintext })
      return `${name} has a new key`
    }, 'Failed to replace the key')
    await utils.apiKeys.invalidate()
  }

  async function revoke(key: Key) {
    const name = getKeyName(key)
    const confirmed = await confirm({
      title: `Revoke the key ${name}?`,
      description: 'Requests with this key are refused. You cannot undo this.',
      confirmText: 'Revoke key',
      cancelText: 'Keep key',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await revokeKey.mutateAsync({ id: key.id })
      return `${name} revoked`
    }, 'Failed to revoke the key')
    await utils.apiKeys.invalidate()
  }

  return { replace, revoke, isBusy: rotateKey.isPending || revokeKey.isPending }
}
