import { useState } from 'react'
import { getKeyName, type NewKey } from '@/app/admin/api-access/api-key'
import {
  DEFAULT_LIMITS,
  getExpiryError,
  getLimitsErrors,
  readExpiry,
  readLimits,
} from '@/app/admin/api-access/key-limits'
import { FormDialog } from '@/components/admin'
import { Autocomplete, FormField, Input, SwitchField } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { LimitsFields } from './LimitsFields'

interface Props {
  /** The chosen owner at the start. */
  owner?: SelectOption
  /** Only a Super Admin can add a key without limits. */
  canAddSystemKey: boolean
  onClose: () => void
  onAdded: (key: NewKey) => void
}

export function AddKeyDialog(props: Props) {
  const utils = api.useUtils()
  const userOptions = useUserOptions()
  const [owner, setOwner] = useState<SelectOption | null>(props.owner ?? null)
  const [name, setName] = useState('')
  const [limits, setLimits] = useState(DEFAULT_LIMITS)
  const [isSystemKey, setIsSystemKey] = useState(false)
  const [isChecked, setIsChecked] = useState(false)
  const limitsErrors = isSystemKey
    ? { expiresAt: getExpiryError(limits.expiresAt) }
    : getLimitsErrors(limits)
  const createKey = api.apiKeys.adminCreate.useMutation({
    onSuccess: async ({ apiKey, plaintext }) => {
      props.onClose()
      props.onAdded({ id: apiKey.id, name: getKeyName(apiKey), plaintext })
      await utils.apiKeys.invalidate()
    },
  })

  function submit() {
    setIsChecked(true)
    if (!owner || Object.values(limitsErrors).some(Boolean)) return
    createKey.mutate({
      userId: owner.id,
      name: name.trim() || undefined,
      expiresAt: readExpiry(limits.expiresAt),
      isSystemKey,
      ...(isSystemKey ? {} : readLimits(limits)),
    })
  }

  return (
    <FormDialog
      title="Add key"
      submitLabel="Add key"
      isSaving={createKey.isPending}
      error={
        createKey.error ? getErrorMessage(createKey.error, 'Failed to add the key.') : undefined
      }
      onClose={props.onClose}
      onSubmit={submit}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="User"
          isRequired
          error={isChecked && !owner ? 'Choose the user of the key.' : undefined}
        >
          {(field) => (
            <Autocomplete
              {...field}
              aria-label="User"
              value={owner?.id}
              selectedOption={owner}
              options={userOptions}
              onChange={(_id, option) => setOwner(option)}
              placeholder="Choose a user"
              searchPlaceholder="Search name or email"
            />
          )}
        </FormField>
        <FormField label="Name" note="optional">
          {(field) => (
            <Input
              {...field}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="For example Discord bot"
              maxLength={100}
            />
          )}
        </FormField>
      </div>
      <LimitsFields
        draft={limits}
        errors={isChecked ? limitsErrors : {}}
        onChange={(changes) => setLimits((current) => ({ ...current, ...changes }))}
        isUnlimited={isSystemKey}
      />
      {props.canAddSystemKey && (
        <SwitchField
          label="System key without limits"
          hint="Only for the apps of EmuReady itself"
          checked={isSystemKey}
          onChange={setIsSystemKey}
        />
      )}
    </FormDialog>
  )
}
