import { type CustomFieldType } from '@orm'

export interface CompatibilityCustomFieldValue {
  id?: string
  value: unknown
  customFieldDefinition: {
    id?: string
    type: CustomFieldType
    label?: string
    name?: string | null
    options?: unknown
    defaultValue?: unknown
    rangeDecimals?: number | null
    rangeUnit?: string | null
    categoryId?: string | null
    categoryOrder?: number
    displayOrder?: number
    category?: { id: string; name: string; displayOrder?: number } | null
  }
}
