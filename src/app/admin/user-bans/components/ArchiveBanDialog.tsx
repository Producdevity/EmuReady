import { useState } from 'react'
import { type UserBan } from '@/app/admin/user-bans/ban'
import { useBanChange } from '@/app/admin/user-bans/useBanChange'
import { getUserName } from '@/app/admin/utils/user-name'
import { FormDialog } from '@/components/admin'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  ban: UserBan
  onClose: () => void
}

export function ArchiveBanDialog(props: Props) {
  const { ban } = props
  const name = getUserName(ban.user)
  const [typedName, setTypedName] = useState('')
  const archive = api.userBans.delete.useMutation(useBanChange('Ban archived', props.onClose))

  return (
    <FormDialog
      title={`Archive the ban of ${name}?`}
      submitLabel="Archive ban"
      submitVariant="danger"
      cancelLabel="Cancel"
      isSaving={archive.isPending}
      isSubmitDisabled={typedName.trim() !== name}
      error={
        archive.error ? getErrorMessage(archive.error, 'Failed to archive the ban.') : undefined
      }
      onClose={props.onClose}
      onSubmit={() => archive.mutate({ id: ban.id })}
    >
      <p>
        {ban.isActive
          ? `This also lifts the ban and sends ${name} a notification. The ban stays in the list as lifted, with a note that you archived it.`
          : 'The ban stays in the list as lifted, with a note that you archived it.'}
      </p>
      <FormField label={`Enter "${name}" to confirm`} isRequired>
        {(field) => (
          <Input
            {...field}
            autoComplete="off"
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
