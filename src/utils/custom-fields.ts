import { CustomFieldType } from '@orm'

export interface CustomFieldOptionUI {
  value: string
  label: string
}

export function parseCustomFieldOptions(field: {
  type: CustomFieldType
  options?: unknown
}): CustomFieldOptionUI[] | undefined {
  if (field.type !== CustomFieldType.SELECT || !Array.isArray(field.options)) return undefined

  return field.options.reduce((acc: CustomFieldOptionUI[], opt: unknown) => {
    if (typeof opt === 'object' && opt !== null && 'value' in opt && 'label' in opt) {
      const knownOpt = opt as { value: unknown; label: unknown }
      acc.push({
        value: String(knownOpt.value),
        label: String(knownOpt.label),
      })
    }
    return acc
  }, [])
}

interface FieldWithDefault {
  id: string
  isRequired: boolean
  defaultValue?: unknown
}

interface CustomFieldAnswer {
  customFieldDefinitionId: string
  value?: unknown
}

type CustomFieldAnswers = readonly CustomFieldAnswer[] | null | undefined

/** A required setting with a default already has its answer in a new report. */
export function needsAnswer(field: Pick<FieldWithDefault, 'isRequired' | 'defaultValue'>): boolean {
  return field.isRequired && isCustomFieldValueEmpty(field.defaultValue)
}

/** Form values for a new report, one per field: its answer, else its default, else `null`. */
export function getCustomFieldFormValues(
  fields: readonly FieldWithDefault[],
  answers: CustomFieldAnswers,
) {
  const values = new Map(
    (answers ?? []).map((answer) => [answer.customFieldDefinitionId, answer.value]),
  )
  return fields.map((field) => ({
    customFieldDefinitionId: field.id,
    value: (values.has(field.id) ? values.get(field.id) : field.defaultValue) ?? null,
  }))
}

/** Whether the form values hold one answer per field, in the order of the fields. */
export function hasAnswerPerField(
  fields: readonly Pick<FieldWithDefault, 'id'>[],
  answers: CustomFieldAnswers,
): boolean {
  return (
    fields.length === (answers ?? []).length &&
    fields.every((field, index) => answers?.[index].customFieldDefinitionId === field.id)
  )
}

/**
 * Form values for a saved report. Its author didn't choose the defaults of unanswered fields, so
 * only fields that need an answer get them.
 */
export function getSavedCustomFieldFormValues(
  fields: readonly FieldWithDefault[],
  answers: CustomFieldAnswers,
) {
  return getCustomFieldFormValues(
    fields.map((field) => (field.isRequired ? field : { ...field, defaultValue: null })),
    getAnsweredCustomFields(answers),
  )
}

export function getAnsweredCustomFields<TAnswer extends CustomFieldAnswer>(
  answers: readonly TAnswer[] | null | undefined,
): TAnswer[] {
  return (answers ?? []).filter((answer) => !isCustomFieldValueEmpty(answer.value))
}

/** Older reports can hold a number as text with its unit, such as "85%". */
export function parseRangeAnswer(value: unknown): number | null {
  const parsed = parseFloat(String(value))
  return Number.isNaN(parsed) ? null : parsed
}

export function isCustomFieldValueEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'boolean') return false
  if (typeof value === 'number') return Number.isNaN(value)
  if (typeof value === 'string') return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  if (value instanceof Date) return false
  if (typeof value === 'object') return Object.keys(value).length === 0

  return false
}
