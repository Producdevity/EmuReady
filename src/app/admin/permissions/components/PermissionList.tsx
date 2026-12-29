import { Copy, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  getRoleNames,
  GROUP_NAMES,
  type MatrixPermission,
} from '@/app/admin/permissions/permission-changes'
import { CannotDeleteDialog } from '@/components/admin'
import { ActionMenu, ActionMenuItem, Badge, List, ListRow, useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { runWithToast } from '@/utils/runWithToast'
import { PermissionDialog } from './PermissionDialog'

interface Props {
  permissions: MatrixPermission[]
  canChange: boolean
}

export function PermissionList(props: Props) {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const deletePermission = api.permissions.delete.useMutation()
  const [edited, setEdited] = useState<MatrixPermission | null>(null)
  const [inUse, setInUse] = useState<MatrixPermission | null>(null)

  async function remove(permission: MatrixPermission) {
    if (getRoleNames(permission).length > 0) {
      setInUse(permission)
      return
    }
    const confirmed = await confirm({
      title: `Delete the permission ${permission.label}?`,
      description: 'You cannot undo this.',
      confirmText: 'Delete permission',
      cancelText: 'Keep permission',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await deletePermission.mutateAsync({ id: permission.id })
      return 'Permission deleted'
    }, 'Failed to delete the permission')
    await utils.permissions.invalidate()
  }

  if (props.permissions.length === 0) return null

  return (
    <>
      <List aria-label="Permissions" surface="flat">
        {props.permissions.map((permission) => (
          <ListRow
            key={permission.id}
            title={permission.label}
            detail={
              <>
                {permission.description && <span className="block">{permission.description}</span>}
                <span className="block">{getRoleNames(permission).join(', ') || 'No role'}</span>
              </>
            }
            trailing={
              <>
                {permission.category && (
                  <Badge className="max-sm:hidden">{GROUP_NAMES[permission.category]}</Badge>
                )}
                <ActionMenu label={`Actions for ${permission.label}`} variant="ghost">
                  {props.canChange && (
                    <ActionMenuItem
                      icon={Pencil}
                      label="Edit"
                      onSelect={() => setEdited(permission)}
                    />
                  )}
                  <ActionMenuItem
                    icon={Copy}
                    label="Copy key"
                    onSelect={() => copyToClipboard(permission.key, 'the key')}
                  />
                  <ActionMenuItem
                    icon={Copy}
                    label="Copy ID"
                    onSelect={() => copyToClipboard(permission.id, 'the ID')}
                  />
                  {props.canChange && !permission.isSystem && (
                    <ActionMenuItem
                      icon={Trash2}
                      label="Delete"
                      isDanger
                      onSelect={() => void remove(permission)}
                    />
                  )}
                </ActionMenu>
              </>
            }
          />
        ))}
      </List>
      {edited && <PermissionDialog permission={edited} onClose={() => setEdited(null)} />}
      {inUse && (
        <CannotDeleteDialog name={inUse.label} onClose={() => setInUse(null)}>
          {`Remove it from these roles first: ${getRoleNames(inUse).join(', ')}.`}
        </CannotDeleteDialog>
      )}
    </>
  )
}
