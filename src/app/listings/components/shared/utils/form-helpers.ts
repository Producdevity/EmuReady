import { getSavedCustomFieldFormValues } from '@/utils/custom-fields'

interface SavedValue {
  customFieldDefinition: { id: string }
  value: unknown
}

/** Form values for editing a report, including fields that were added after it was written. */
export function initializeCustomFieldValues(
  savedValues: readonly SavedValue[],
  fields: Parameters<typeof getSavedCustomFieldFormValues>[0],
) {
  return getSavedCustomFieldFormValues(
    fields,
    savedValues.map((saved) => ({
      customFieldDefinitionId: saved.customFieldDefinition.id,
      value: saved.value,
    })),
  )
}
