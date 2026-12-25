import { useState } from 'react'
import { type AdminApiKey, getKeyName } from '@/app/admin/api-access/api-key'
import {
  createLimitsDraft,
  getLimitsErrors,
  readExpiry,
  readLimits,
} from '@/app/admin/api-access/key-limits'
import { FormDialog } from '@/components/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { LimitsFields } from './LimitsFields'

interface Props {
  apiKey: AdminApiKey
  onClose: () => void
}

export function LimitsDialog(props: Props) {
  const { apiKey } = props
  const utils = api.useUtils()
  const [draft, setDraft] = useState(() => createLimitsDraft(apiKey))
  const [isChecked, setIsChecked] = useState(false)
  const errors = getLimitsErrors(draft)
  const saveLimits = api.apiKeys.adminUpdateQuota.useMutation({
    onSuccess: async () => {
      toast.success('Limits saved')
      await utils.apiKeys.invalidate()
      props.onClose()
    },
  })

  function submit() {
    setIsChecked(true)
    if (Object.keys(errors).length > 0) return
    saveLimits.mutate({
      id: apiKey.id,
      ...readLimits(draft),
      expiresAt: readExpiry(draft.expiresAt) ?? null,
    })
  }

  return (
    <FormDialog
      title={`Limits of ${getKeyName(apiKey)}`}
      submitLabel="Save limits"
      isSaving={saveLimits.isPending}
      error={
        saveLimits.error
          ? getErrorMessage(saveLimits.error, 'Failed to save the limits.')
          : undefined
      }
      onClose={props.onClose}
      onSubmit={submit}
    >
      <LimitsFields
        draft={draft}
        errors={isChecked ? errors : {}}
        onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
      />
    </FormDialog>
  )
}
