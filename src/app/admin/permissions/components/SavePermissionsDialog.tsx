import { useState } from 'react'
import {
  type PermissionChange,
  type PermissionChanges,
  withoutChange,
} from '@/app/admin/permissions/permission-changes'
import { FormDialog } from '@/components/admin'
import { Badge, List, ListRow } from '@/components/ui'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { formatUserRole } from '@/utils/format'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'

interface Props {
  changes: PermissionChanges
  onChange: (changes: PermissionChanges) => void
  onClose: () => void
}

export function SavePermissionsDialog(props: Props) {
  const utils = api.useUtils()
  const allow = api.permissions.assignPermissionToRole.useMutation()
  const remove = api.permissions.removePermissionFromRole.useMutation()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string>()
  const entries = [...props.changes.values()]
  const title = `Save ${formatCountLabel('change', entries.length)}?`

  function saveChange({ role, permissionId, isAllowed }: PermissionChange) {
    return (isAllowed ? allow : remove).mutateAsync({ role, permissionId })
  }

  async function save() {
    setIsSaving(true)
    setError(undefined)
    let left = props.changes
    try {
      // One after the other, so every change has its own entry in the log and a failure leaves
      // the rest on the page.
      for (const change of entries) {
        await saveChange(change)
        left = withoutChange(left, change)
      }
      toast.success('Permissions saved')
    } catch (caught) {
      logger.error('Failed to save the permissions:', caught)
      setError(getErrorMessage(caught, 'Failed to save the permissions.'))
    }
    await utils.permissions.invalidate()
    props.onChange(left)
    setIsSaving(false)
    if (left.size === 0) props.onClose()
  }

  return (
    <FormDialog
      title={title}
      submitLabel={entries.length === 1 ? 'Save change' : 'Save changes'}
      cancelLabel="Keep editing"
      isSaving={isSaving}
      error={error}
      onClose={props.onClose}
      onSubmit={() => void save()}
    >
      <List surface="flat" className="bg-well">
        {entries.map((change) => (
          <ListRow
            key={`${change.role}:${change.permissionId}`}
            title={formatUserRole(change.role)}
            detail={change.label}
            trailing={
              change.isAllowed ? (
                <Badge variant="success">Allowed</Badge>
              ) : (
                <Badge variant="danger">Removed</Badge>
              )
            }
          />
        ))}
      </List>
      <p className="text-sm text-soft">
        The changes apply immediately and are written to the permission log.
      </p>
    </FormDialog>
  )
}
