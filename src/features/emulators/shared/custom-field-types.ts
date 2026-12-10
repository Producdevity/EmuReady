import { CustomFieldType } from '@orm'

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  [CustomFieldType.TEXT]: 'Text',
  [CustomFieldType.TEXTAREA]: 'Long Text',
  [CustomFieldType.URL]: 'URL',
  [CustomFieldType.BOOLEAN]: 'Yes/No',
  [CustomFieldType.SELECT]: 'Dropdown',
  [CustomFieldType.RANGE]: 'Range (Slider)',
}

export const CUSTOM_FIELD_TYPE_OPTIONS = Object.values(CustomFieldType).map((value) => ({
  value,
  label: CUSTOM_FIELD_TYPE_LABELS[value],
}))
