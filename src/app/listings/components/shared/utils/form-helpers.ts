import { getSavedCustomFieldFormValues, parseRangeAnswer } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'

interface SavedValue {
  customFieldDefinition: { id: string; type: CustomFieldType }
  value: unknown
}

export function initializeCustomFieldValues(
  savedValues: readonly SavedValue[],
  fields: Parameters<typeof getSavedCustomFieldFormValues>[0],
) {
  return getSavedCustomFieldFormValues(
    fields,
    savedValues.map((saved) => ({
      customFieldDefinitionId: saved.customFieldDefinition.id,
      value:
        saved.customFieldDefinition.type === CustomFieldType.RANGE
          ? parseRangeAnswer(saved.value)
          : saved.value,
    })),
  )
}
