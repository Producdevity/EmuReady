import { type ReactNode } from 'react'
import { toSnakeCase } from 'remeda'
import { FormField, Input, Select, Toggle } from '@/components/ui'
import { supportsPlaceholder } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { CUSTOM_FIELD_TYPE_OPTIONS } from '@/features/emulators/shared/custom-field-types'
import { CustomFieldType } from '@orm'
import { type SettingDraft, type SettingErrors } from './setting-draft'
import { SettingDefault } from './SettingDefault'
import { SettingRange } from './SettingRange'
import { SettingValues } from './SettingValues'

function toInternalName(label: string) {
  return toSnakeCase(label)
    .normalize('NFD')
    .replace(/[^a-z0-9_]+/g, '')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '')
}

interface Props {
  draft: SettingDraft
  errors: SettingErrors
  onChange: (changes: Partial<SettingDraft>) => void
  /** The field for the group, which an emulator and a template choose in their own way. */
  groupField: ReactNode
}

/** The fields of one setting, for an emulator as well as for a template. */
export function SettingFields(props: Props) {
  const { draft, errors, onChange } = props

  return (
    <>
      <FormField label="Label" error={errors.label} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.label}
            onChange={({ target }) =>
              onChange({
                label: target.value,
                ...(draft.isNameAutomatic && { name: toInternalName(target.value) }),
              })
            }
            placeholder="For example Driver Version"
          />
        )}
      </FormField>
      <FormField
        label="Internal name"
        hint="Used by the API and in the config file"
        error={errors.name}
        isRequired
      >
        {(field) => (
          <Input
            {...field}
            value={draft.name}
            onChange={({ target }) => onChange({ name: target.value, isNameAutomatic: false })}
            placeholder="driver_version"
          />
        )}
      </FormField>
      <FormField label="Type">
        {(field) => (
          <Select
            {...field}
            label="Type"
            hideLabel
            options={CUSTOM_FIELD_TYPE_OPTIONS}
            value={draft.type}
            onChange={(type) => onChange({ type, defaultValue: '' })}
          />
        )}
      </FormField>
      {props.groupField}
      {draft.type === CustomFieldType.SELECT && (
        <SettingValues draft={draft} errors={errors} onChange={onChange} />
      )}
      {draft.type === CustomFieldType.RANGE && (
        <SettingRange draft={draft} errors={errors} onChange={onChange} />
      )}
      <SettingDefault draft={draft} error={errors.defaultValue} onChange={onChange} />
      {supportsPlaceholder(draft.type) && (
        <FormField label="Example in the field" error={errors.placeholder}>
          {(field) => (
            <Input
              {...field}
              value={draft.placeholder}
              onChange={({ target }) => onChange({ placeholder: target.value })}
              placeholder="For example Turnip 25.3"
            />
          )}
        </FormField>
      )}
      <Toggle
        checked={draft.isRequired}
        onChange={(isRequired) => onChange({ isRequired })}
        label={
          <>
            Required
            <span className="block text-sm font-normal text-soft">
              Reports cannot be sent without it
            </span>
          </>
        }
      />
    </>
  )
}
