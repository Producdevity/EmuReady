import { type LimitsDraft, type LimitsErrors } from '@/app/admin/api-access/key-limits'
import { FormField, Input } from '@/components/ui'
import { ExpiryField } from './ExpiryField'

const LIMITS = [
  { key: 'monthlyQuota', label: 'Limit a month' },
  { key: 'weeklyQuota', label: 'Limit a week' },
  { key: 'burstQuota', label: 'Limit per minute' },
] as const

interface Props {
  draft: LimitsDraft
  errors: LimitsErrors
  onChange: (changes: Partial<LimitsDraft>) => void
  isSystemKey?: boolean
}

export function LimitsFields(props: Props) {
  const { draft, errors, onChange } = props

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {LIMITS.map(({ key, label }) => (
          <FormField key={key} label={label} error={props.isSystemKey ? undefined : errors[key]}>
            {(field) => (
              <Input
                {...field}
                inputMode="numeric"
                value={props.isSystemKey ? '' : draft[key]}
                placeholder={props.isSystemKey ? 'Normal limit' : undefined}
                disabled={props.isSystemKey}
                onChange={(event) => onChange({ [key]: event.target.value.trim() })}
              />
            )}
          </FormField>
        ))}
        <ExpiryField
          value={draft.expiresAt}
          error={errors.expiresAt}
          onChange={(expiresAt) => onChange({ expiresAt })}
        />
      </div>
      {!props.isSystemKey && (
        <p className="text-sm text-soft">
          0 means no limit for that period. With 0 in all three, the key gets the normal limit per
          IP address or user.
        </p>
      )}
    </div>
  )
}
