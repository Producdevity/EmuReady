import {
  type CustomFieldOutput,
  type ReorderCustomFields,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'

type OrderedField = Pick<CustomFieldOutput, 'id' | 'categoryId' | 'categoryOrder'>
type FieldOrder = Pick<ReorderCustomFields, 'categoryId' | 'fieldIds'>

export function getCategoryFields<T extends OrderedField>(fields: T[], categoryId: string | null) {
  return fields
    .filter((field) => field.categoryId === categoryId)
    .sort((a, b) => a.categoryOrder - b.categoryOrder)
}

/** The new order of the category the field lands in, or null when nothing moves. */
export function moveField(
  fields: OrderedField[],
  fieldId: string,
  target: { categoryId: string | null; overFieldId?: string },
): FieldOrder | null {
  const moved = fields.find((field) => field.id === fieldId)
  if (!moved) return null
  const ids = getCategoryFields(fields, target.categoryId).map((field) => field.id)
  const from = ids.indexOf(fieldId)
  const over = target.overFieldId ? ids.indexOf(target.overFieldId) : -1
  if (from !== -1 && (over === -1 || over === from)) return null

  const fieldIds = ids.filter((id) => id !== fieldId)
  fieldIds.splice(over === -1 ? fieldIds.length : over, 0, fieldId)
  return { categoryId: target.categoryId, fieldIds }
}

export function applyFieldOrder<T extends OrderedField>(fields: T[], order: FieldOrder): T[] {
  const positions = new Map(order.fieldIds.map((id, index) => [id, index]))
  return fields.map((field) => {
    const position = positions.get(field.id)
    return position === undefined
      ? field
      : { ...field, categoryId: order.categoryId, categoryOrder: position }
  })
}
