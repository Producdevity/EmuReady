import { type LimitsDraft, type LimitsErrors } from '@/app/admin/api-access/key-limits'
import { FormField, Input } from '@/components/ui'

const LIMITS = [
  { key: 'monthlyQuota', label: 'Limit a month' },
  { key: 'weeklyQuota', label: 'Limit a week' },
  { key: 'burstQuota', label: 'Limit per minute' },
] as const

interface Props {
  draft: LimitsDraft
  errors: LimitsErrors
  onChange: (changes: Partial<LimitsDraft>) => void
  /** A system key has no limits, but can expire. */
  isUnlimited?: boolean
}

export function LimitsFields(props: Props) {
  const { draft, errors, onChange } = props

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {LIMITS.map(({ key, label }) => (
          <FormField key={key} label={label} error={props.isUnlimited ? undefined : errors[key]}>
            {(field) => (
              <Input
                {...field}
                inputMode="numeric"
                value={props.isUnlimited ? '' : draft[key]}
                placeholder={props.isUnlimited ? 'No limit' : undefined}
                disabled={props.isUnlimited}
                onChange={(event) => onChange({ [key]: event.target.value.trim() })}
              />
            )}
          </FormField>
        ))}
        <FormField label="Expires" note="optional" error={errors.expiresAt}>
          {(field) => (
            <Input
              {...field}
              type="datetime-local"
              value={draft.expiresAt}
              onChange={(event) => onChange({ expiresAt: event.target.value })}
            />
          )}
        </FormField>
      </div>
      {!props.isUnlimited && <p className="text-sm text-soft">0 means no limit.</p>}
    </div>
  )
}
