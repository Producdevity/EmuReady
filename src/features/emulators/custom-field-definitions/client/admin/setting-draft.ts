import { type z } from 'zod'
import {
  type CustomFieldAttributes,
  parseStoredDefault,
  supportsPlaceholder,
} from '@/features/emulators/shared/custom-field-attributes.schemas'
import { FilterValueSchema } from '@/schemas/common'
import { CustomFieldType } from '@orm'

export interface SettingValueDraft {
  key: string
  value: string
  label: string
}

export interface SettingDraft {
  label: string
  name: string
  isNameAutomatic: boolean
  type: CustomFieldType
  group: string
  options: SettingValueDraft[]
  defaultValue: string
  placeholder: string
  rangeMin: string
  rangeMax: string
  rangeUnit: string
  rangeDecimals: string
  isRequired: boolean
}

/** Messages by the path of the field, for example "options.0.value". */
export type SettingErrors = Readonly<Record<string, string>>

interface StoredSetting extends Omit<CustomFieldAttributes, 'options' | 'defaultValue'> {
  name: string
  label: string
  options: unknown
  defaultValue: unknown
}

let lastValueKey = 0

export function createValueDraft(option = { value: '', label: '' }): SettingValueDraft {
  lastValueKey += 1
  return { key: `value-${lastValueKey}`, ...option }
}

export function createSettingDraft(setting: StoredSetting | undefined, group = ''): SettingDraft {
  const options = FilterValueSchema.array().safeParse(setting?.options)
  const type = setting?.type ?? CustomFieldType.TEXT

  return {
    label: setting?.label ?? '',
    name: setting?.name ?? '',
    isNameAutomatic: !setting,
    type,
    group,
    options: (options.data ?? []).map(createValueDraft),
    defaultValue: String(parseStoredDefault(type, setting?.defaultValue) ?? ''),
    placeholder: setting?.placeholder ?? '',
    rangeMin: String(setting?.rangeMin ?? ''),
    rangeMax: String(setting?.rangeMax ?? ''),
    rangeUnit: setting?.rangeUnit ?? '',
    rangeDecimals: String(setting?.rangeDecimals ?? 0),
    isRequired: setting?.isRequired ?? false,
  }
}

export function readSettingDraft(draft: SettingDraft) {
  const { type } = draft
  const isRange = type === CustomFieldType.RANGE

  return {
    label: draft.label,
    name: draft.name,
    type,
    isRequired: draft.isRequired,
    options:
      type === CustomFieldType.SELECT
        ? draft.options.map(({ value, label }) => ({ value, label }))
        : [],
    defaultValue: toDefaultValue(type, draft.defaultValue),
    placeholder: supportsPlaceholder(type) ? draft.placeholder || null : null,
    rangeMin: isRange ? toNumber(draft.rangeMin) : null,
    rangeMax: isRange ? toNumber(draft.rangeMax) : null,
    rangeUnit: isRange ? draft.rangeUnit || null : null,
    rangeDecimals: isRange ? (toNumber(draft.rangeDecimals) ?? 0) : null,
  }
}

function toNumber(value: string) {
  return value.trim() === '' ? null : Number(value)
}

function toDefaultValue(type: CustomFieldType, value: string) {
  if (value === '') return null
  if (type === CustomFieldType.BOOLEAN) return value === 'true'
  return type === CustomFieldType.RANGE ? toNumber(value) : value
}

export function getSettingErrors(error: z.ZodError | undefined): SettingErrors {
  const messages = new Map<string, string>()
  for (const issue of error?.issues ?? []) {
    const path = issue.path.join('.')
    if (!messages.has(path)) messages.set(path, issue.message)
  }
  return Object.fromEntries(messages)
}
