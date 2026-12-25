import { useState } from 'react'
import { type VerifiedDeveloper } from '@/app/admin/verified-developers/verified-developer'
import { FormDialog } from '@/components/admin'
import { Autocomplete, Avatar, FormField, TextArea } from '@/components/ui'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { toEmulatorOption } from '@/utils/options'
import { Role } from '@orm'

interface Props {
  /** The entry to change. Without it the dialog adds one. */
  developer?: VerifiedDeveloper
  onClose: () => void
}

export function DeveloperDialog(props: Props) {
  const { developer } = props
  const utils = api.useUtils()
  const userOptions = useUserOptions(Role.DEVELOPER)
  const emulatorOptions = useEmulatorOptions()
  const [userId, setUserId] = useState(developer?.user.id ?? null)
  const [emulatorId, setEmulatorId] = useState(developer?.emulator.id ?? null)
  const [notes, setNotes] = useState(developer?.notes ?? '')

  const callbacks = {
    onSuccess: async () => {
      toast.success(developer ? 'Developer saved' : 'Developer added')
      await utils.verifiedDevelopers.invalidate()
      props.onClose()
    },
  }
  const add = api.verifiedDevelopers.verifyDeveloper.useMutation(callbacks)
  const update = api.verifiedDevelopers.updateVerifiedDeveloper.useMutation(callbacks)
  const failure = add.error ?? update.error

  return (
    <FormDialog
      title={developer ? 'Edit developer' : 'Add developer'}
      description="Verified developers can change the settings of their emulator and verify reports."
      submitLabel={developer ? 'Save developer' : 'Add developer'}
      isSaving={add.isPending || update.isPending}
      isSubmitDisabled={!userId || !emulatorId}
      error={failure ? getErrorMessage(failure, 'Failed to save the developer.') : undefined}
      onClose={props.onClose}
      onSubmit={() => {
        if (!userId || !emulatorId) return
        const input = { emulatorId, notes: notes.trim() || null }
        if (developer) update.mutate({ id: developer.id, ...input })
        else add.mutate({ userId, ...input })
      }}
    >
      {developer ? (
        <div className="flex items-center gap-3.5">
          <Avatar
            name={developer.user.name ?? developer.user.email}
            src={developer.user.profileImage}
          />
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">
              {developer.user.name ?? developer.user.email}
            </p>
            <p className="text-sm wrap-anywhere text-soft">{developer.user.email}</p>
          </div>
        </div>
      ) : (
        <FormField label="User" hint="Only users with the role Developer are listed." isRequired>
          {(field) => (
            <Autocomplete
              {...field}
              aria-label="User"
              options={userOptions}
              value={userId}
              onChange={setUserId}
              placeholder="Choose a developer"
              searchPlaceholder="Search name or email"
            />
          )}
        </FormField>
      )}
      <FormField label="Emulator" isRequired>
        {(field) => (
          <Autocomplete
            {...field}
            aria-label="Emulator"
            options={emulatorOptions}
            value={emulatorId}
            onChange={setEmulatorId}
            selectedOption={developer && toEmulatorOption(developer.emulator)}
            placeholder="Choose an emulator"
            searchPlaceholder="Search emulators"
          />
        )}
      </FormField>
      <FormField label="Note" note="optional" hint="Only staff can see it.">
        {(field) => (
          <TextArea
            {...field}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
