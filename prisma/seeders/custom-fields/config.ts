import {
  CustomFieldConfigSchema,
  type ConfigField,
  type CustomFieldConfig,
} from '@/features/emulators/custom-field-config/shared/config.schemas'

export type CustomFieldSeed = Pick<ConfigField, 'name' | 'label' | 'type'> &
  Partial<
    Omit<ConfigField, 'name' | 'label' | 'type' | 'category' | 'displayOrder' | 'categoryOrder'>
  >

/** A `null` category holds the uncategorized fields. */
export type CustomFieldGroup = readonly [
  category: string | null,
  fields: readonly CustomFieldSeed[],
]

/** Categories and fields are ordered as they are listed. */
export function defineCustomFieldConfig(groups: readonly CustomFieldGroup[]): CustomFieldConfig {
  return CustomFieldConfigSchema.parse({
    version: 1,
    categories: groups
      .flatMap(([name]) => (name === null ? [] : [name]))
      .map((name, displayOrder) => ({ name, displayOrder })),
    fields: groups
      .flatMap(([category, fields]) =>
        fields.map((field, categoryOrder) => ({ ...field, category, categoryOrder })),
      )
      .map((field, displayOrder) => ({ ...field, displayOrder })),
  })
}

interface PositionedField {
  name: string
  category: string | null
  displayOrder: number
  categoryOrder: number
}

/**
 * Groups fields as the report form shows them (`sortCustomFieldsByCategory`): categories by their
 * order, uncategorized last, and fields by their position in the group.
 */
export function groupFields<T extends PositionedField>(
  categories: readonly { name: string; displayOrder: number }[],
  fields: readonly T[],
) {
  const names = [...categories]
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
    .map((category) => category.name)
  return [...names, null]
    .map(
      (category) =>
        [
          category,
          fields
            .filter((field) => field.category === category)
            .sort(
              (a, b) =>
                a.categoryOrder - b.categoryOrder ||
                a.displayOrder - b.displayOrder ||
                a.name.localeCompare(b.name),
            ),
        ] as const,
    )
    .filter(([, items]) => items.length > 0)
}
