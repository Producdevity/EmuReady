import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { FormDialog } from '@/components/admin'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  onClose: () => void
}

/** Everything but the name is filled in on the page of the new emulator. */
export function AddEmulatorDialog(props: Props) {
  const router = useRouter()
  const utils = api.useUtils()
  const [name, setName] = useState('')
  const createEmulator = api.emulators.create.useMutation({
    onSuccess: async (emulator) => {
      toast.success(`${name.trim()} added`)
      await Promise.all([
        utils.emulators.getForAdmin.invalidate(),
        utils.emulators.stats.invalidate(),
      ])
      router.push(`${ADMIN_ROUTES.EMULATORS}/${emulator.id}`)
      props.onClose()
    },
  })

  return (
    <FormDialog
      title="Add emulator"
      submitLabel="Add emulator"
      size="md"
      isSaving={createEmulator.isPending}
      isSubmitDisabled={!name.trim()}
      error={
        createEmulator.error
          ? getErrorMessage(createEmulator.error, 'Failed to add the emulator.')
          : undefined
      }
      onClose={props.onClose}
      onSubmit={() => createEmulator.mutate({ name: name.trim() })}
    >
      <FormField label="Name" isRequired>
        {(field) => (
          <Input
            {...field}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
