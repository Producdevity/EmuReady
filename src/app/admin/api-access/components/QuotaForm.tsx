import { format } from 'date-fns'
import { useId, useState } from 'react'
import { normalizeExpiration } from '@/app/admin/api-access/utils/normalize-expiration'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Input,
  DialogFooter,
  Button,
} from '@/components/ui'
import { type Props as AdminQuotaDialogProps, type QuotaFormState } from './AdminQuotaDialog'
import { QuotaInputField } from './QuotaInputField'

type Props = Omit<AdminQuotaDialogProps, 'keyId' | 'keys'> & {
  apiKey: AdminQuotaDialogProps['keys'][number]
}

export function QuotaForm(props: Props) {
  const expirationInputId = useId()
  const [state, setState] = useState<QuotaFormState>(() => ({
    id: props.apiKey.id,
    monthlyQuota: props.apiKey.monthlyQuota,
    weeklyQuota: props.apiKey.weeklyQuota,
    burstQuota: props.apiKey.burstQuota,
    expiresAt: props.apiKey.expiresAt
      ? format(new Date(props.apiKey.expiresAt), "yyyy-MM-dd'T'HH:mm")
      : null,
  }))
  const [dateError, setDateError] = useState<string | null>(null)

  return (
    <Dialog open={true} onOpenChange={(open) => (!open ? props.onClose() : null)}>
      <DialogContent className="w-full max-w-3xl">
        <DialogHeader>
          <DialogTitle>Update quotas</DialogTitle>
          <DialogDescription>
            Adjust request ceilings and optional expiry for <strong>{props.apiKey.name}</strong>.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <QuotaInputField
            label="Monthly quota"
            value={state.monthlyQuota}
            onChange={(value) => setState((prev) => ({ ...prev, monthlyQuota: value }))}
          />
          <QuotaInputField
            label="Weekly quota"
            value={state.weeklyQuota}
            onChange={(value) => setState((prev) => ({ ...prev, weeklyQuota: value }))}
          />
          <QuotaInputField
            label="Burst per minute"
            value={state.burstQuota}
            onChange={(value) => setState((prev) => ({ ...prev, burstQuota: value }))}
          />
        </div>
        <div className="grid gap-2">
          <label
            htmlFor={expirationInputId}
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Expiration (optional)
          </label>
          <Input
            id={expirationInputId}
            type="datetime-local"
            value={state.expiresAt ?? ''}
            onChange={(event) => {
              setDateError(null)
              setState((prev) => ({ ...prev, expiresAt: event.target.value || null }))
            }}
            className="w-full"
          />
          {dateError && <p className="text-xs text-red-500 dark:text-red-400">{dateError}</p>}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => props.onClose()}
            disabled={props.isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={async () => {
              const normalizedExpiration = normalizeExpiration(state.expiresAt)
              if (normalizedExpiration.error) {
                setDateError(normalizedExpiration.error)
                return
              }

              const saved = await props.onSubmit({
                ...state,
                expiresAt: normalizedExpiration.iso,
              })
              if (saved) props.onClose()
            }}
            disabled={props.isSubmitting}
          >
            {props.isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
