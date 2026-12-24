import { z } from 'zod'
import {
  CustomFieldInputSchema,
  type CustomFieldOutput,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { supportsPlaceholder } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { CustomFieldType } from '@orm'

const FormValuesSchema = z.object({
  label: z.string(),
  name: z.string(),
  type: z.enum(CustomFieldType),
  categoryId: z.string(),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
  defaultValue: z.string(),
  placeholder: z.string(),
  rangeMin: z.string(),
  rangeMax: z.string(),
  rangeUnit: z.string(),
  rangeDecimals: z.string(),
  isRequired: z.boolean(),
})

export type FieldFormValues = z.output<typeof FormValuesSchema>

export const FieldFormSchema = FormValuesSchema.transform(
  (values): z.input<typeof CustomFieldInputSchema> => {
    const isRange = values.type === CustomFieldType.RANGE
    return {
      label: values.label,
      name: values.name,
      type: values.type,
      categoryId: values.categoryId || null,
      isRequired: values.isRequired,
      options: values.type === CustomFieldType.SELECT ? values.options : [],
      defaultValue: toDefaultValue(values.type, values.defaultValue),
      placeholder: supportsPlaceholder(values.type) ? values.placeholder || null : null,
      rangeMin: isRange ? toNumber(values.rangeMin) : null,
      rangeMax: isRange ? toNumber(values.rangeMax) : null,
      rangeUnit: isRange ? values.rangeUnit || null : null,
      rangeDecimals: isRange ? (toNumber(values.rangeDecimals) ?? 0) : null,
    }
  },
).pipe(CustomFieldInputSchema)

function toNumber(value: string) {
  return value.trim() === '' ? null : Number(value)
}

function toDefaultValue(type: CustomFieldType, value: string) {
  if (value === '') return null
  if (type === CustomFieldType.BOOLEAN) return value === 'true'
  return type === CustomFieldType.RANGE ? toNumber(value) : value
}

export function toFieldFormValues(field: CustomFieldOutput | null): FieldFormValues {
  return {
    label: field?.label ?? '',
    name: field?.name ?? '',
    type: field?.type ?? CustomFieldType.TEXT,
    categoryId: field?.categoryId ?? '',
    options: field?.options ?? [],
    defaultValue: String(field?.defaultValue ?? ''),
    placeholder: field?.placeholder ?? '',
    rangeMin: String(field?.rangeMin ?? ''),
    rangeMax: String(field?.rangeMax ?? ''),
    rangeUnit: field?.rangeUnit ?? '',
    rangeDecimals: String(field?.rangeDecimals ?? 0),
    isRequired: field?.isRequired ?? false,
  }
}
