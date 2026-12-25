import { useState } from 'react'
import { type AdminUser } from '@/app/admin/users/user'
import { getUserName } from '@/app/admin/utils/user-name'
import { FormDialog } from '@/components/admin'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'

interface Props {
  user: AdminUser
  onClose: () => void
  onDeleted?: () => void
}

export function DeleteUserDialog(props: Props) {
  const { user } = props
  const name = getUserName(user)
  const reports = user._count.listings
  const utils = api.useUtils()
  const [typedName, setTypedName] = useState('')
  const deleteUser = api.users.delete.useMutation({
    onSuccess: async () => {
      toast.success(`${name} is deleted`)
      props.onClose()
      props.onDeleted?.()
      await utils.users.get.invalidate()
      await utils.users.stats.invalidate()
    },
  })

  return (
    <FormDialog
      title={`Delete the user ${name}?`}
      submitLabel="Delete user"
      submitVariant="destructive"
      cancelLabel="Keep user"
      isSaving={deleteUser.isPending}
      isSubmitDisabled={typedName.trim() !== name}
      error={
        deleteUser.error
          ? getErrorMessage(deleteUser.error, 'Failed to delete the user.')
          : undefined
      }
      onClose={props.onClose}
      onSubmit={() => deleteUser.mutate({ userId: user.id })}
    >
      <div className="space-y-2">
        <p>The account, votes and comments are deleted. You cannot undo this.</p>
        {reports > 0 && (
          <p>{`${formatCountLabel('report', reports)} by this user ${reports === 1 ? 'stays' : 'stay'} without a name.`}</p>
        )}
        {user.isBanned && reports > 0 && (
          <p>Approved reports go back to pending, because the user is banned.</p>
        )}
      </div>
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
