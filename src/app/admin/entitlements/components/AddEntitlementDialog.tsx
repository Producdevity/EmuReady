import { useState } from 'react'
import { SOURCE_NAMES } from '@/app/admin/entitlements/entitlement'
import { FormDialog } from '@/components/admin'
import { Autocomplete, FormField, Input, Select, TextArea } from '@/components/ui'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { EntitlementSource } from '@orm'

const SOURCE_OPTIONS = [
  EntitlementSource.MANUAL,
  EntitlementSource.PLAY,
  EntitlementSource.PATREON,
].map((value) => ({ value, label: SOURCE_NAMES[value] }))

interface Props {
  /** The user who gets it. Without it the dialog asks. */
  user?: { id: string; name: string }
  onClose: () => void
}

export function AddEntitlementDialog(props: Props) {
  const utils = api.useUtils()
  const userOptions = useUserOptions()
  const [userId, setUserId] = useState(props.user?.id ?? null)
  const [source, setSource] = useState<EntitlementSource>(EntitlementSource.MANUAL)
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const grant = api.adminEntitlements.grant.useMutation({
    onSuccess: async () => {
      toast.success('Entitlement added')
      await utils.adminEntitlements.invalidate()
      props.onClose()
    },
  })

  return (
    <FormDialog
      title={props.user ? `Add an entitlement for ${props.user.name}` : 'Add entitlement'}
      description="The user can download beta versions of the Android app."
      submitLabel="Add entitlement"
      isSaving={grant.isPending}
      isSubmitDisabled={!userId}
      error={
        grant.error ? getErrorMessage(grant.error, 'Failed to add the entitlement.') : undefined
      }
      onClose={props.onClose}
      onSubmit={() => {
        if (!userId) return
        grant.mutate({
          userId,
          source,
          referenceId: reference.trim() || undefined,
          notes: notes.trim() || undefined,
        })
      }}
    >
      {!props.user && (
        <Autocomplete
          label="User"
          options={userOptions}
          value={userId}
          onChange={setUserId}
          placeholder="Choose a user"
          searchPlaceholder="Search name or email"
          aria-required
        />
      )}
      <Select label="Source" options={SOURCE_OPTIONS} value={source} onChange={setSource} />
      <FormField label="Reference" note="optional">
        {(field) => (
          <Input
            {...field}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="GPA.0000-0000-0000-00000 or a transaction ID"
          />
        )}
      </FormField>
      <FormField label="Staff note" note="optional" hint="Users never see it.">
        {(field) => (
          <TextArea
            {...field}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
