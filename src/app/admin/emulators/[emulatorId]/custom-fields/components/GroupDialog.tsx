import { useState } from 'react'
import { FormDialog } from '@/components/admin'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'

interface Props {
  emulatorId: string
  /** The group to rename. Without it the dialog adds one. */
  group: { id: string; name: string } | null
  onClose: () => void
}

export function GroupDialog(props: Props) {
  const { emulatorId, group } = props
  const [name, setName] = useState(group?.name ?? '')
  const utils = api.useUtils()
  const createGroup = api.customFieldCategories.create.useMutation({ onSuccess: handleSaved })
  const renameGroup = api.customFieldCategories.update.useMutation({ onSuccess: handleSaved })
  const newName = name.trim()

  async function handleSaved() {
    await Promise.all([
      utils.customFieldCategories.getByEmulator.invalidate({ emulatorId }),
      utils.customFieldDefinitions.getByEmulator.invalidate({ emulatorId }),
    ])
    toast.success(group ? 'Group renamed' : `${newName} added`)
    props.onClose()
  }

  return (
    <FormDialog
      title={group ? `Rename ${group.name}` : 'Add group'}
      submitLabel={group ? 'Rename group' : 'Add group'}
      size="md"
      isSaving={createGroup.isPending || renameGroup.isPending}
      isSubmitDisabled={!newName || newName === group?.name}
      error={(createGroup.error ?? renameGroup.error)?.message}
      onClose={props.onClose}
      onSubmit={() => {
        if (group) renameGroup.mutate({ id: group.id, name: newName })
        else createGroup.mutate({ emulatorId, name: newName })
      }}
    >
      <FormField label="Name" isRequired>
        {(field) => (
          <Input
            {...field}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            placeholder="For example Graphics"
          />
        )}
      </FormField>
    </FormDialog>
  )
}
