import { FormField, Input, Select } from '@/components/ui'
import { type SettingDraft, type SettingErrors } from './setting-draft'

const DECIMALS = ['0', '1', '2', '3', '4', '5'].map((value) => ({ value, label: value }))

interface Props {
  draft: SettingDraft
  errors: SettingErrors
  onChange: (changes: Partial<SettingDraft>) => void
}

export function SettingRange(props: Props) {
  const { draft, errors, onChange } = props

  return (
    <div className="grid grid-cols-2 gap-4">
      <FormField label="Lowest" error={errors.rangeMin} isRequired>
        {(field) => (
          <Input
            {...field}
            type="number"
            step="any"
            value={draft.rangeMin}
            onChange={({ target }) => onChange({ rangeMin: target.value })}
          />
        )}
      </FormField>
      <FormField label="Highest" error={errors.rangeMax} isRequired>
        {(field) => (
          <Input
            {...field}
            type="number"
            step="any"
            value={draft.rangeMax}
            onChange={({ target }) => onChange({ rangeMax: target.value })}
          />
        )}
      </FormField>
      <FormField label="Unit" error={errors.rangeUnit}>
        {(field) => (
          <Input
            {...field}
            value={draft.rangeUnit}
            onChange={({ target }) => onChange({ rangeUnit: target.value })}
            placeholder="For example %"
          />
        )}
      </FormField>
      <FormField label="Decimals" error={errors.rangeDecimals}>
        {(field) => (
          <Select
            {...field}
            label="Decimals"
            hideLabel
            options={DECIMALS}
            value={draft.rangeDecimals}
            onChange={(rangeDecimals) => onChange({ rangeDecimals })}
          />
        )}
      </FormField>
    </div>
  )
}
