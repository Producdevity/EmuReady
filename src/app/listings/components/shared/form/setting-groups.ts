import { isCustomFieldValueEmpty, needsAnswer } from '@/utils/custom-fields'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'

export interface SettingField {
  id: string
  isRequired: boolean
  defaultValue?: unknown
  categoryId?: string | null
  categoryOrder?: number
  displayOrder?: number
  category?: { name: string; displayOrder: number } | null
}

/** The index is the place of the setting in the form values. */
interface Setting<TField> {
  index: number
  field: TField
}

interface SettingGroup<TField> {
  id: string
  name: string
  settings: Setting<TField>[]
}

export interface GroupedSettings<TField> {
  shown: Setting<TField>[]
  groups: SettingGroup<TField>[]
}

/** The first category and every setting without a default stay in view, the rest can be opened. */
export function groupSettings<TField extends SettingField>(
  fields: readonly TField[],
): GroupedSettings<TField> {
  const [first, ...others] = sortCustomFieldsByCategory(
    fields.map((field, index) => ({ index, field, customFieldDefinition: field })),
  )
  const isAlwaysShown = (setting: Setting<TField>) =>
    !setting.field.categoryId || needsAnswer(setting.field)

  return {
    shown: [
      ...(first?.fields ?? []),
      ...others.flatMap((category) => category.fields.filter(isAlwaysShown)),
    ],
    groups: others
      .map((category): SettingGroup<TField> => ({
        id: category.categoryId,
        name: category.categoryName,
        settings: category.fields.filter((setting) => !isAlwaysShown(setting)),
      }))
      .filter((group) => group.settings.length > 0),
  }
}

export type SettingAnswers = readonly { value?: unknown }[] | null | undefined

export function countChangedSettings(
  settings: readonly Setting<SettingField>[],
  answers: SettingAnswers,
): number {
  return settings.filter(({ index, field }) => {
    const value = answers?.[index]?.value
    return !isCustomFieldValueEmpty(value) && value !== field.defaultValue
  }).length
}
