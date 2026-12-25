import { useId } from 'react'
import {
  Field,
  FormField,
  getFieldControlProps,
  Input,
  SegmentedControl,
  Select,
  TextArea,
} from '@/components/ui'
import { CustomFieldType } from '@orm'
import { type SettingDraft } from './setting-draft'

const SWITCH_DEFAULTS = [
  { value: 'true', label: 'On' },
  { value: 'false', label: 'Off' },
  { value: '', label: 'Not set' },
]

interface Props {
  draft: SettingDraft
  error: string | undefined
  onChange: (changes: Partial<SettingDraft>) => void
}

export function SettingDefault(props: Props) {
  const { draft, error } = props
  const id = useId()
  const change = (defaultValue: string) => props.onChange({ defaultValue })

  if (draft.type === CustomFieldType.BOOLEAN) {
    return (
      <Field id={id} label="Default" error={error} isGroup>
        <SegmentedControl
          {...getFieldControlProps({ id, error })}
          label="Default"
          options={SWITCH_DEFAULTS}
          value={draft.defaultValue}
          onChange={change}
        />
      </Field>
    )
  }

  return (
    <FormField label="Default" error={error}>
      {(field) =>
        draft.type === CustomFieldType.SELECT ? (
          <Select
            {...field}
            label="Default"
            hideLabel
            options={[
              { value: '', label: 'Not set' },
              ...draft.options.filter((option) => option.value && option.label),
            ]}
            value={draft.defaultValue}
            onChange={change}
          />
        ) : draft.type === CustomFieldType.TEXTAREA ? (
          <TextArea
            {...field}
            rows={3}
            value={draft.defaultValue}
            onChange={({ target }) => change(target.value)}
          />
        ) : (
          <Input
            {...field}
            {...(draft.type === CustomFieldType.RANGE && { type: 'number', step: 'any' })}
            inputMode={draft.type === CustomFieldType.URL ? 'url' : undefined}
            value={draft.defaultValue}
            onChange={({ target }) => change(target.value)}
          />
        )
      }
    </FormField>
  )
}
