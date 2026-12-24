import { type useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { getCustomFieldFormValues } from '@/utils/custom-fields'

/** Saving a moderator's correction must not answer a setting on behalf of the report's author. */
export function keepAuthorAnswers(
  fields: ReturnType<typeof useEmulatorCustomFields>['fields'],
  answers: Parameters<typeof getCustomFieldFormValues>[1],
) {
  return getCustomFieldFormValues(
    fields.map((field) => ({ id: field.id, isRequired: false })),
    answers,
  )
}
