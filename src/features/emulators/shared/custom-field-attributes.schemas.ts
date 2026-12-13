import { z } from 'zod'
import { CustomFieldType } from '@orm'

export function supportsPlaceholder(type: CustomFieldType) {
  return (
    type === CustomFieldType.TEXT ||
    type === CustomFieldType.TEXTAREA ||
    type === CustomFieldType.URL
  )
}

export const CustomFieldOptionSchema = z
  .object({
    value: z.string().min(1, 'Enter a value.').max(500),
    label: z.string().min(1, 'Enter a label.').max(200),
  })
  .strict()

export const CustomFieldNameSchema = z
  .string()
  .min(1, 'Enter a name.')
  .max(100)
  .regex(/^[a-z0-9_]*$/, 'Use only lowercase letters, numbers and underscores.')

export const CustomFieldLabelSchema = z.string().trim().min(1, 'Enter a label.').max(200)

export const CustomFieldAttributesSchema = z
  .object({
    type: z.nativeEnum(CustomFieldType),
    isRequired: z.boolean().default(false),
    options: z.array(CustomFieldOptionSchema).max(500).default([]),
    defaultValue: z
      .union([z.string().max(10_000), z.boolean(), z.number().finite(), z.null()])
      .default(null),
    placeholder: z.string().max(500).nullable().default(null),
    rangeMin: z.number().finite().nullable().default(null),
    rangeMax: z.number().finite().nullable().default(null),
    rangeUnit: z.string().max(50).nullable().default(null),
    rangeDecimals: z.number().int().min(0).max(5).nullable().default(null),
  })
  .strict()

export type CustomFieldAttributes = z.output<typeof CustomFieldAttributesSchema>

export function normalizeRangeDefault(value: CustomFieldAttributes['defaultValue']) {
  if (typeof value !== 'string') return value
  const number = value.trim() ? Number(value) : NaN
  return Number.isFinite(number) ? number : value
}

export function parseStoredDefault(
  type: CustomFieldType,
  value: unknown,
): CustomFieldAttributes['defaultValue'] {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
    return null
  }
  if (type === CustomFieldType.BOOLEAN && (value === 'true' || value === 'false')) {
    return value === 'true'
  }
  return type === CustomFieldType.RANGE ? normalizeRangeDefault(value) : value
}

/** The bounds the report form gives a range field stored without them. */
export const RANGE_FALLBACK = { min: 0, max: 100 } as const

/**
 * Without `answeredOptions`, every previous option counts as answered. With it, an option no report
 * chose may be removed.
 */
export function findIncompatibleChange(
  previous: CustomFieldAttributes,
  next: CustomFieldAttributes,
  answeredOptions?: ReadonlySet<string>,
): string | null {
  if (previous.type !== next.type) return 'change the type of'
  if (next.type === CustomFieldType.SELECT) {
    const values = new Set(next.options.map((option) => option.value))
    return previous.options.every(
      (option) => values.has(option.value) || answeredOptions?.has(option.value) === false,
    )
      ? null
      : 'remove options from'
  }
  if (next.type !== CustomFieldType.RANGE) return null
  if ((previous.rangeUnit ?? '') !== (next.rangeUnit ?? '')) return 'change the unit of'
  const isNarrower =
    (next.rangeMin ?? RANGE_FALLBACK.min) > (previous.rangeMin ?? RANGE_FALLBACK.min) ||
    (next.rangeMax ?? RANGE_FALLBACK.max) < (previous.rangeMax ?? RANGE_FALLBACK.max) ||
    (next.rangeDecimals ?? 0) < (previous.rangeDecimals ?? 0)
  return isNarrower ? 'narrow the range of' : null
}

export function validateCustomFieldAttributes(field: CustomFieldAttributes, ctx: z.RefinementCtx) {
  function issue(path: string, message: string) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message })
  }

  if (field.placeholder !== null && !supportsPlaceholder(field.type)) {
    issue('placeholder', 'Only text, textarea and URL fields support placeholders.')
  }

  if (field.type === CustomFieldType.SELECT) {
    if (field.options.length === 0) issue('options', 'Add at least one option.')
    if (new Set(field.options.map((option) => option.value)).size !== field.options.length) {
      issue('options', 'Option values must be unique.')
    }
    if (
      field.defaultValue !== null &&
      !field.options.some((option) => option.value === field.defaultValue)
    ) {
      issue('defaultValue', 'The default must match an option value.')
    }
  } else if (field.options.length > 0) {
    issue('options', 'Only select fields support options.')
  }

  if (field.type === CustomFieldType.RANGE) {
    if (field.rangeMin === null || field.rangeMax === null || field.rangeMin >= field.rangeMax) {
      issue('rangeMin', 'The minimum must be below the maximum.')
    }
  } else if (
    [field.rangeMin, field.rangeMax, field.rangeUnit, field.rangeDecimals].some(
      (value) => value !== null,
    )
  ) {
    issue('rangeMin', 'Only range fields support range settings.')
  }

  if (field.defaultValue === null) return
  if (field.type === CustomFieldType.BOOLEAN && typeof field.defaultValue !== 'boolean') {
    issue('defaultValue', 'Boolean fields require a boolean default.')
  } else if (field.type === CustomFieldType.RANGE) {
    if (
      typeof field.defaultValue !== 'number' ||
      field.defaultValue < (field.rangeMin ?? 0) ||
      field.defaultValue > (field.rangeMax ?? 0)
    ) {
      issue('defaultValue', 'The default must be a number within the range.')
    }
  } else if (field.type !== CustomFieldType.BOOLEAN && typeof field.defaultValue !== 'string') {
    issue('defaultValue', 'This field requires a string default.')
  } else if (
    field.type === CustomFieldType.URL &&
    field.defaultValue !== '' &&
    !z.string().url().safeParse(field.defaultValue).success
  ) {
    issue('defaultValue', 'The default must be a valid URL.')
  }
}
