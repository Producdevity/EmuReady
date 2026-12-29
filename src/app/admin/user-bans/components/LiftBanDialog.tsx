import { useState } from 'react'
import { type UserBan } from '@/app/admin/user-bans/ban'
import { useBanChange } from '@/app/admin/user-bans/useBanChange'
import { getUserName } from '@/app/admin/utils/user-name'
import { FormDialog } from '@/components/admin'
import { FormField, TextArea } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  ban: UserBan
  onClose: () => void
}

export function LiftBanDialog(props: Props) {
  const { ban } = props
  const [notes, setNotes] = useState('')
  const lift = api.userBans.lift.useMutation(useBanChange('Ban lifted', props.onClose))

  return (
    <FormDialog
      title={`Lift the ban of ${getUserName(ban.user)}?`}
      submitLabel="Lift ban"
      cancelLabel="Keep ban"
      isSaving={lift.isPending}
      error={lift.error ? getErrorMessage(lift.error, 'Failed to lift the ban.') : undefined}
      onClose={props.onClose}
      onSubmit={() => lift.mutate({ id: ban.id, notes: notes.trim() || undefined })}
    >
      <p>
        {ban.votesNullified
          ? 'The user gets a notification. The votes that the ban stopped count again, unless another ban stopped them too.'
          : 'The user gets a notification.'}
      </p>
      <FormField label="Staff note" note="optional" hint="Only staff can see it.">
        {(field) => (
          <TextArea
            {...field}
            rows={2}
            maxLength={CHAR_LIMITS.NOTES}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
