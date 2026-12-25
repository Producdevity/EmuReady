import { useState } from 'react'
import { type AdminApiKey, getKeyName } from '@/app/admin/api-access/api-key'
import {
  createLimitsDraft,
  getExpiryError,
  getLimitsErrors,
  readExpiry,
  readLimits,
} from '@/app/admin/api-access/key-limits'
import { FormDialog } from '@/components/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { ExpiryField } from './ExpiryField'
import { LimitsFields } from './LimitsFields'

interface Props {
  apiKey: AdminApiKey
  onClose: () => void
}

/** The limits and the expiry of a key. A system key only has an expiry. */
export function LimitsDialog(props: Props) {
  const { apiKey } = props
  const utils = api.useUtils()
  const [draft, setDraft] = useState(() => createLimitsDraft(apiKey))
  const [isChecked, setIsChecked] = useState(false)
  const errors = apiKey.isSystemKey
    ? { expiresAt: getExpiryError(draft.expiresAt) }
    : getLimitsErrors(draft)
  const subject = apiKey.isSystemKey ? 'expiry' : 'limits'
  const saveLimits = api.apiKeys.adminUpdateQuota.useMutation({
    onSuccess: async () => {
      toast.success(apiKey.isSystemKey ? 'Expiry saved' : 'Limits saved')
      await utils.apiKeys.invalidate()
      props.onClose()
    },
  })

  function submit() {
    setIsChecked(true)
    if (Object.values(errors).some(Boolean)) return
    saveLimits.mutate({
      id: apiKey.id,
      ...(apiKey.isSystemKey ? {} : readLimits(draft)),
      expiresAt: readExpiry(draft.expiresAt) ?? null,
    })
  }

  return (
    <FormDialog
      title={`${apiKey.isSystemKey ? 'Expiry' : 'Limits'} of ${getKeyName(apiKey)}`}
      submitLabel={`Save ${subject}`}
      isSaving={saveLimits.isPending}
      error={
        saveLimits.error
          ? getErrorMessage(saveLimits.error, `Failed to save the ${subject}.`)
          : undefined
      }
      onClose={props.onClose}
      onSubmit={submit}
    >
      {apiKey.isSystemKey ? (
        <ExpiryField
          value={draft.expiresAt}
          error={isChecked ? errors.expiresAt : undefined}
          onChange={(expiresAt) => setDraft((current) => ({ ...current, expiresAt }))}
        />
      ) : (
        <LimitsFields
          draft={draft}
          errors={isChecked ? errors : {}}
          onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
        />
      )}
    </FormDialog>
  )
}
