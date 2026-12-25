import { isDetailField } from '@/constants/customFields'
import {
  type CustomFieldOptionUI,
  isCustomFieldValueEmpty,
  needsAnswer,
} from '@/utils/custom-fields'
import { isDefaultValue } from '@/utils/format-custom-field-value'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { type CustomFieldType } from '@orm'

export interface SettingField {
  id: string
  name: string
  type: CustomFieldType
  isRequired: boolean
  parsedOptions?: CustomFieldOptionUI[]
  defaultValue?: unknown
  categoryId?: string | null
  categoryOrder?: number
  displayOrder?: number
  category?: { name: string; displayOrder: number } | null
}

/** The index is the place of the field in the form values. */
export interface Setting<TField> {
  index: number
  field: TField
}

export interface SettingGroup<TField> {
  id: string
  name: string
  settings: Setting<TField>[]
}

/** The settings of the emulator by category, without the fields that describe the report. */
export function groupSettings<TField extends SettingField>(
  fields: readonly TField[],
): SettingGroup<TField>[] {
  return sortCustomFieldsByCategory(
    fields
      .map((field, index) => ({ index, field, customFieldDefinition: field }))
      .filter(({ field }) => !isDetailField(field.name)),
  ).map((category) => ({
    id: category.categoryId,
    name: category.categoryName,
    settings: category.fields,
  }))
}

export function findDetailSettings<TField extends SettingField>(
  fields: readonly TField[],
  names: readonly string[],
): Setting<TField>[] {
  return names.flatMap((name) => {
    const index = fields.findIndex((field) => field.name === name)
    return index === -1 ? [] : [{ index, field: fields[index] }]
  })
}

export type SettingAnswers = readonly { value?: unknown }[] | null | undefined

export function isChangedSetting(
  { index, field }: Setting<SettingField>,
  answers: SettingAnswers,
): boolean {
  const value = answers?.[index]?.value
  return (
    !isCustomFieldValueEmpty(value) &&
    !isDefaultValue({ value, customFieldDefinition: { ...field, options: field.parsedOptions } })
  )
}

/** Changed settings, and those the report can't do without. */
export function isListedSetting(setting: Setting<SettingField>, answers: SettingAnswers): boolean {
  return needsAnswer(setting.field) || isChangedSetting(setting, answers)
}
