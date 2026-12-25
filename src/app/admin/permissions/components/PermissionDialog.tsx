import { useState } from 'react'
import { GROUP_NAMES, type MatrixPermission } from '@/app/admin/permissions/permission-changes'
import { FormDialog } from '@/components/admin'
import { FormField, Input, Select } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { CreatePermissionSchema } from '@/schemas/permission'
import getErrorMessage from '@/utils/getErrorMessage'
import { PermissionCategory } from '@orm'

const GROUP_OPTIONS = Object.values(PermissionCategory).map((value) => ({
  value,
  label: GROUP_NAMES[value],
}))

interface Props {
  /** The permission to change. Without it the dialog adds one. */
  permission?: MatrixPermission
  onClose: () => void
}

export function PermissionDialog(props: Props) {
  const { permission } = props
  const utils = api.useUtils()
  const [draft, setDraft] = useState({
    label: permission?.label ?? '',
    key: permission?.key ?? '',
    description: permission?.description ?? '',
    category: permission?.category ?? PermissionCategory.CONTENT,
  })
  const [isChecked, setIsChecked] = useState(false)
  const change = (changes: Partial<typeof draft>) =>
    setDraft((current) => ({ ...current, ...changes }))

  const callbacks = {
    onSuccess: async () => {
      toast.success(permission ? 'Permission saved' : 'Permission added')
      await utils.permissions.invalidate()
      props.onClose()
    },
  }
  const create = api.permissions.create.useMutation(callbacks)
  const update = api.permissions.update.useMutation(callbacks)
  const failure = create.error ?? update.error
  const hasLabel = draft.label.trim() !== ''
  const isKeyValid = CreatePermissionSchema.shape.key.safeParse(draft.key).success

  function submit() {
    setIsChecked(true)
    const input = { ...draft, label: draft.label.trim(), description: draft.description.trim() }
    if (!hasLabel) return
    if (permission) {
      update.mutate({
        id: permission.id,
        label: input.label,
        description: input.description,
        category: input.category,
      })
    } else if (isKeyValid) create.mutate(input)
  }

  return (
    <FormDialog
      title={permission ? `Edit ${permission.label}` : 'Add permission'}
      submitLabel={permission ? 'Save permission' : 'Add permission'}
      isSaving={create.isPending || update.isPending}
      error={failure ? getErrorMessage(failure, 'Failed to save the permission.') : undefined}
      onClose={props.onClose}
      onSubmit={submit}
    >
      <FormField
        label="Name"
        isRequired
        error={isChecked && !hasLabel ? 'Enter a name.' : undefined}
      >
        {(field) => (
          <Input
            {...field}
            value={draft.label}
            onChange={(event) => change({ label: event.target.value })}
            placeholder="For example Delete games"
            maxLength={100}
          />
        )}
      </FormField>
      <FormField
        label="Key"
        isRequired={!permission}
        hint="Used in the code. It cannot be changed later."
        error={
          isChecked && !permission && !isKeyValid ? 'Use lower case letters and _ only.' : undefined
        }
      >
        {(field) => (
          <Input
            {...field}
            value={draft.key}
            onChange={(event) => change({ key: event.target.value })}
            placeholder="delete_games"
            disabled={Boolean(permission)}
            maxLength={100}
          />
        )}
      </FormField>
      <Select
        label="Group"
        options={GROUP_OPTIONS}
        value={draft.category}
        onChange={(category) => change({ category })}
      />
      <FormField label="Meaning" note="optional">
        {(field) => (
          <Input
            {...field}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
            maxLength={500}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
