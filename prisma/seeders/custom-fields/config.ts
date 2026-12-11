import {
  CustomFieldConfigSchema,
  type ConfigField,
  type CustomFieldConfig,
} from '@/features/emulators/custom-field-config/shared/config.schemas'

export type CustomFieldSeed = Pick<ConfigField, 'name' | 'label' | 'type'> &
  Partial<
    Omit<ConfigField, 'name' | 'label' | 'type' | 'category' | 'displayOrder' | 'categoryOrder'>
  >

export type CustomFieldGroup = readonly [category: string, fields: readonly CustomFieldSeed[]]

/** Categories and fields are ordered as they are listed. */
export function defineCustomFieldConfig(groups: readonly CustomFieldGroup[]): CustomFieldConfig {
  return CustomFieldConfigSchema.parse({
    version: 1,
    categories: groups.map(([name], displayOrder) => ({ name, displayOrder })),
    fields: groups
      .flatMap(([category, fields]) =>
        fields.map((field, categoryOrder) => ({ ...field, category, categoryOrder })),
      )
      .map((field, displayOrder) => ({ ...field, displayOrder })),
  })
}
