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

/** Form state can hold holes and bare `{ value }` entries written by inputs that mount before the sync. */
type CustomFieldFormAnswers = readonly (Partial<CustomFieldAnswer> | undefined)[] | null | undefined

/** Form values for a new report, one per field: its answer, else its default, else `null`. */
export function getCustomFieldFormValues(
  fields: readonly FieldWithDefault[],
  answers: CustomFieldFormAnswers,
) {
  const values = new Map<string, unknown>()
  for (const answer of answers ?? []) {
    if (answer?.customFieldDefinitionId) values.set(answer.customFieldDefinitionId, answer.value)
  }
  return fields.map((field) => ({
    customFieldDefinitionId: field.id,
    value: (values.has(field.id) ? values.get(field.id) : field.defaultValue) ?? null,
  }))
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
