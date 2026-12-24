import { isNullish } from 'remeda'
import type { CompatibilityCustomFieldValue } from '@/components/compatibility/custom-fields'

export function isDefaultValue(fieldValue: CompatibilityCustomFieldValue): boolean {
  const defaultValue = fieldValue.customFieldDefinition.defaultValue
  const currentValue = fieldValue.value

  if (isNullish(defaultValue)) return false

  if (typeof defaultValue === 'object' && typeof currentValue === 'object') {
    return JSON.stringify(defaultValue) === JSON.stringify(currentValue)
  }

  return defaultValue === currentValue
}
