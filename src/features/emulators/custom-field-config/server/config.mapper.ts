import { createHash } from 'node:crypto'
import {
  ConfigCategorySchema,
  ConfigFieldSchema,
  CustomFieldConfigSchema,
  type CustomFieldConfigSnapshot,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import {
  parseStoredDefault,
  supportsPlaceholder,
} from '@/features/emulators/shared/custom-field-attributes.schemas'
import { AppError } from '@/lib/errors'
import { CustomFieldType } from '@orm'
import { type ConfigEmulatorRecord } from './persistence/config.prisma'

type ConfigFieldRecord = ConfigEmulatorRecord['customFieldDefinitions'][number]

/** The stored field in config shape, keeping only the attributes its type uses. Not validated. */
export function toConfigFieldInput(field: ConfigFieldRecord) {
  return {
    id: field.id,
    name: field.name,
    label: field.label,
    type: field.type,
    category: field.category?.name ?? null,
    options: field.type === CustomFieldType.SELECT ? (field.options ?? []) : [],
    defaultValue: parseStoredDefault(field.type, field.defaultValue),
    placeholder: supportsPlaceholder(field.type) ? field.placeholder : null,
    rangeMin: field.type === CustomFieldType.RANGE ? field.rangeMin : null,
    rangeMax: field.type === CustomFieldType.RANGE ? field.rangeMax : null,
    rangeUnit: field.type === CustomFieldType.RANGE ? field.rangeUnit : null,
    rangeDecimals: field.type === CustomFieldType.RANGE ? field.rangeDecimals : null,
    isRequired: field.isRequired,
    displayOrder: field.displayOrder,
    categoryOrder: field.categoryOrder,
  }
}

export function toConfigField(field: ConfigFieldRecord) {
  const result = ConfigFieldSchema.safeParse(toConfigFieldInput(field))
  if (!result.success)
    return AppError.badRequest(
      `Field "${field.name}" has invalid settings. Correct it in the field editor before editing its JSON configuration.`,
    )
  return result.data
}

export function toConfigSnapshot(emulator: ConfigEmulatorRecord): CustomFieldConfigSnapshot {
  const result = CustomFieldConfigSchema.safeParse({
    version: 1,
    categories: emulator.customFieldCategories.map((category) => {
      const result = ConfigCategorySchema.safeParse(category)
      if (!result.success)
        return AppError.badRequest(
          `Category "${category.name}" has invalid settings. Correct it in the category editor before editing its JSON configuration.`,
        )
      return result.data
    }),
    fields: emulator.customFieldDefinitions.map(toConfigField),
  })
  if (!result.success)
    return AppError.badRequest(
      `Emulator "${emulator.id}" has invalid field or category settings. Correct them before editing its JSON configuration.`,
    )

  return {
    configuration: result.data,
    revision: createHash('sha256').update(JSON.stringify(result.data)).digest('hex'),
  }
}
