import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import {
  getDriverLabel,
  isListedDriverValue,
} from '@/features/custom-fields/driver/shared/driver-version'
import { CustomFieldType } from '@orm'
import { isCustomFieldValueEmpty } from './custom-fields'

interface CustomFieldDefinition {
  type: CustomFieldType
  name?: string | null
  options?: unknown
  defaultValue?: unknown
  rangeDecimals?: number | null
  rangeUnit?: string | null
}

interface CustomFieldAnswer {
  value: unknown
  customFieldDefinition: CustomFieldDefinition
}

interface SelectOption {
  value: string
  label: string
}

function isSelectOption(value: unknown): value is SelectOption {
  if (typeof value !== 'object' || value === null) return false
  if (!('value' in value) || !('label' in value)) return false
  return typeof value.value === 'string' && typeof value.label === 'string'
}

function getSelectOptions(value: unknown): SelectOption[] {
  if (!Array.isArray(value)) return []
  return value.filter(isSelectOption)
}

function formatDriverVersion(value: string): string {
  if (isListedDriverValue(value)) return getDriverLabel(value)

  try {
    const parsed: unknown = JSON.parse(value)
    if (typeof parsed !== 'object' || parsed === null) return value
    if ('display' in parsed && typeof parsed.display === 'string') return parsed.display
    if ('release' in parsed && typeof parsed.release === 'string') return parsed.release
    return 'Custom Driver'
  } catch {
    return value
  }
}

function toDisplayText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

/** Older reports store some range answers as text: "85" formats like 85, "1280x960" stays as written. */
function toRangeNumber(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value.trim())) return null
  return Number(value)
}

export function formatCustomFieldValue(fieldValue: CustomFieldAnswer): string {
  const { value, customFieldDefinition: field } = fieldValue

  switch (field.type) {
    case CustomFieldType.BOOLEAN:
      return value ? 'On' : 'Off'

    case CustomFieldType.SELECT: {
      const text = toDisplayText(value)
      return getSelectOptions(field.options).find((option) => option.value === text)?.label ?? text
    }

    case CustomFieldType.RANGE: {
      const number = toRangeNumber(value)
      if (number === null) return toDisplayText(value)
      return `${number.toFixed(field.rangeDecimals ?? 0)}${field.rangeUnit ?? ''}`
    }

    case CustomFieldType.TEXT: {
      const text = toDisplayText(value)
      return field.name === DRIVER_VERSION_FIELD_NAME ? formatDriverVersion(text) : text
    }

    case CustomFieldType.URL:
    case CustomFieldType.TEXTAREA:
      return toDisplayText(value)
  }
}

/** The default as text, or null when the setting has none. */
export function formatDefaultValue(field: CustomFieldDefinition): string | null {
  return isCustomFieldValueEmpty(field.defaultValue)
    ? null
    : formatCustomFieldValue({ value: field.defaultValue, customFieldDefinition: field })
}

/** Older reports hold some answers as text, so the values are compared as readers see them. */
export function isDefaultValue(answer: CustomFieldAnswer): boolean {
  const defaultValue = formatDefaultValue(answer.customFieldDefinition)
  return defaultValue !== null && defaultValue === formatCustomFieldValue(answer)
}
