import { type z } from 'zod'
import { RESULT_FIELD_NAMES } from '@/constants/customFields'
import {
  isCustomFieldValueValid,
  type CustomFieldDefinitionWithOptions,
} from '@/utils/custom-field-validation'
import {
  getCustomFieldFormValues,
  isCustomFieldValueEmpty,
  parseCustomFieldOptions,
} from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { SavedEmulatorSettingSchema, type LastEmulatorSettingsSchema } from './settings.schemas'

export type SubmittedSettings =
  { customFieldDefinitionId: string; value?: unknown }[] | null | undefined

export function createLastEmulatorSettings(values: SubmittedSettings) {
  return {
    version: 1 as const,
    values: (values ?? []).flatMap((entry) => {
      const parsed = SavedEmulatorSettingSchema.safeParse(entry)
      return parsed.success && !isCustomFieldValueEmpty(parsed.data.value) ? [parsed.data] : []
    }),
  }
}

export function getReusableEmulatorSettings(
  snapshot: z.output<typeof LastEmulatorSettingsSchema>,
  fields: readonly CustomFieldDefinitionWithOptions[],
) {
  const saved = new Map(snapshot?.values.map((entry) => [entry.customFieldDefinitionId, entry]))
  return fields.flatMap((field) => {
    const entry = saved.get(field.id)
    if (!entry || isCustomFieldValueEmpty(entry.value)) return []
    if (RESULT_FIELD_NAMES.includes(field.name)) return []
    if (
      field.type === CustomFieldType.SELECT &&
      !(field.parsedOptions ?? parseCustomFieldOptions(field))?.length
    )
      return []
    return isCustomFieldValueValid(field, entry.value) ? [entry] : []
  })
}

export function hasCustomSettingsDraft(
  values: SubmittedSettings,
  fields: readonly CustomFieldDefinitionWithOptions[],
) {
  const current = getCustomFieldFormValues(fields, values)
  const untouched = getCustomFieldFormValues(fields, [])
  return current.some(
    ({ value }, index) =>
      value !== untouched[index].value &&
      !(isCustomFieldValueEmpty(value) && isCustomFieldValueEmpty(untouched[index].value)),
  )
}

export function applyReusableEmulatorSettings(
  values: SubmittedSettings,
  reusable: z.output<typeof SavedEmulatorSettingSchema>[],
  fields: readonly CustomFieldDefinitionWithOptions[],
) {
  return getCustomFieldFormValues(fields, [...(values ?? []), ...reusable])
}
