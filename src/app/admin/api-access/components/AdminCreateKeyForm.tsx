import { type SubmitEvent, useId, useMemo, useState } from 'react'
import { Autocomplete, Button, Input, Toggle } from '@/components/ui'
import { API_KEY_LIMITS } from '@/data/constants'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { QuotaInputField } from './QuotaInputField'
import { normalizeExpiration } from '../utils/normalize-expiration'

interface SavedQuotas {
  monthlyQuota: number
  weeklyQuota: number
  burstQuota: number
}

interface FormState {
  userId: string
  name?: string
  monthlyQuota: number
  weeklyQuota: number
  burstQuota: number
  expiresAt: string | null
  isSystemKey: boolean
}

interface AdminCreateFormState {
  userId: string
  name?: string
  monthlyQuota?: number
  weeklyQuota?: number
  burstQuota?: number
  expiresAt?: string | null
  isSystemKey: boolean
}

interface Props {
  isSubmitting: boolean
  canCreateSystemKey: boolean
  onSubmit: (state: AdminCreateFormState) => Promise<void>
}

const DEFAULT_ADMIN_FORM_STATE: FormState = {
  userId: '',
  name: undefined,
  monthlyQuota: API_KEY_LIMITS.DEFAULT_MONTHLY,
  weeklyQuota: API_KEY_LIMITS.DEFAULT_WEEKLY,
  burstQuota: API_KEY_LIMITS.DEFAULT_BURST_PER_MINUTE,
  expiresAt: null,
  isSystemKey: false,
}

const DEFAULT_SAVED_QUOTAS: SavedQuotas = {
  monthlyQuota: API_KEY_LIMITS.DEFAULT_MONTHLY,
  weeklyQuota: API_KEY_LIMITS.DEFAULT_WEEKLY,
  burstQuota: API_KEY_LIMITS.DEFAULT_BURST_PER_MINUTE,
}

export function AdminCreateKeyForm(props: Props) {
  const userOptions = useUserOptions()
  const labelInputId = useId()
  const expirationInputId = useId()
  const [formState, setFormState] = useState<FormState>(DEFAULT_ADMIN_FORM_STATE)
  const [savedQuotas, setSavedQuotas] = useState<SavedQuotas>(DEFAULT_SAVED_QUOTAS)
  const [dateError, setDateError] = useState<string | null>(null)

  const isSystemKey = formState.isSystemKey
  const quotaDisplayState = useMemo(() => {
    if (!isSystemKey) return formState
    return {
      ...formState,
      monthlyQuota: savedQuotas.monthlyQuota,
      weeklyQuota: savedQuotas.weeklyQuota,
      burstQuota: savedQuotas.burstQuota,
    }
  }, [formState, isSystemKey, savedQuotas])

  const handleSystemKeyToggle = (nextValue: boolean) => {
    if (!props.canCreateSystemKey) return

    setFormState((prev) => ({
      ...prev,
      isSystemKey: nextValue,
      monthlyQuota: nextValue ? DEFAULT_ADMIN_FORM_STATE.monthlyQuota : savedQuotas.monthlyQuota,
      weeklyQuota: nextValue ? DEFAULT_ADMIN_FORM_STATE.weeklyQuota : savedQuotas.weeklyQuota,
      burstQuota: nextValue ? DEFAULT_ADMIN_FORM_STATE.burstQuota : savedQuotas.burstQuota,
    }))

    if (nextValue) {
      setSavedQuotas({
        monthlyQuota: formState.monthlyQuota,
        weeklyQuota: formState.weeklyQuota,
        burstQuota: formState.burstQuota,
      })
    }

    setDateError(null)
  }

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!formState.userId) {
      toast.error('A target user is required to create a key.')
      return
    }

    const sanitizedName = formState.name?.trim()
    const normalizedExpiration = normalizeExpiration(formState.expiresAt)
    if (normalizedExpiration.error) {
      setDateError(normalizedExpiration.error)
      return
    }

    const payload: AdminCreateFormState = {
      userId: formState.userId,
      name: sanitizedName ? sanitizedName : undefined,
      expiresAt: normalizedExpiration.iso,
      isSystemKey: formState.isSystemKey,
    }

    if (!isSystemKey) {
      payload.monthlyQuota = formState.monthlyQuota
      payload.weeklyQuota = formState.weeklyQuota
      payload.burstQuota = formState.burstQuota
    }

    try {
      await props.onSubmit(payload)
      setFormState(DEFAULT_ADMIN_FORM_STATE)
      setSavedQuotas(DEFAULT_SAVED_QUOTAS)
      setDateError(null)
    } catch {
      // Error messages handled upstream
    }
  }

  return (
    <form className="grid gap-3" onSubmit={handleSubmit}>
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Provision new key</h3>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Assign keys to developers or service accounts. System keys bypass rate limits and are
        reserved for official applications.
      </p>

      <Autocomplete
        label="Assign to user"
        value={formState.userId}
        onChange={(value) => setFormState((prev) => ({ ...prev, userId: value ?? '' }))}
        options={userOptions}
        placeholder="Search users by name or email"
        searchPlaceholder="Search users by name or email"
        aria-required
      />

      <div className="grid gap-2">
        <label
          htmlFor={labelInputId}
          className="text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Label
        </label>
        <Input
          id={labelInputId}
          value={formState.name ?? ''}
          onChange={(event) =>
            setFormState((prev) => ({ ...prev, name: event.target.value || undefined }))
          }
          placeholder="Optional label for the key"
          className="w-full"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <QuotaInputField
          label="Monthly quota"
          value={quotaDisplayState.monthlyQuota}
          onChange={(value) => setFormState((prev) => ({ ...prev, monthlyQuota: value }))}
          disabled={isSystemKey}
        />
        <QuotaInputField
          label="Weekly quota"
          value={quotaDisplayState.weeklyQuota}
          onChange={(value) => setFormState((prev) => ({ ...prev, weeklyQuota: value }))}
          disabled={isSystemKey}
        />
        <QuotaInputField
          label="Burst per minute"
          value={quotaDisplayState.burstQuota}
          onChange={(value) => setFormState((prev) => ({ ...prev, burstQuota: value }))}
          disabled={isSystemKey}
        />
      </div>

      {isSystemKey ? (
        <p className="text-xs text-blue-600 dark:text-blue-300">
          System keys bypass rate limits; quota values above are ignored.
        </p>
      ) : null}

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
          value={formState.expiresAt ?? ''}
          onChange={(event) => {
            setDateError(null)
            setFormState((prev) => ({ ...prev, expiresAt: event.target.value || null }))
          }}
          className="w-full"
        />
        {dateError && <p className="text-xs text-red-500 dark:text-red-400">{dateError}</p>}
      </div>

      <div className="flex items-center gap-3 text-sm">
        <Toggle
          aria-label="Create as system key (unlimited)"
          checked={isSystemKey}
          onChange={handleSystemKeyToggle}
          disabled={!props.canCreateSystemKey}
          size="sm"
        />
        <span
          className={cn(
            'font-medium text-gray-700 dark:text-gray-300',
            !props.canCreateSystemKey ? 'opacity-60' : undefined,
          )}
        >
          Create as system key (unlimited)
        </span>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={props.isSubmitting}>
          {props.isSubmitting ? 'Creating…' : 'Create key'}
        </Button>
      </div>
    </form>
  )
}

export type { AdminCreateFormState }
