import * as z from 'zod'
import {
  CustomFieldAttributesSchema,
  CustomFieldOptionSchema,
  normalizeRangeDefault,
  validateCustomFieldAttributes,
} from '@/features/emulators/shared/custom-field-attributes.schemas'
import { CustomFieldType } from '@orm'

const templateOptionSchema = CustomFieldOptionSchema.extend({
  value: z.string().trim().min(1, 'Enter a value.').max(50),
  label: z.string().trim().min(1, 'Enter a label.').max(100),
})
const orderSchema = z.number().int().min(0).max(2_147_483_647)

export const TemplateFieldSchema = CustomFieldAttributesSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(50)
    .regex(/^[a-z0-9_]*$/, 'Use only lowercase letters, numbers and underscores.'),
  label: z.string().trim().min(1, 'Enter a label.').max(100),
  options: z.array(templateOptionSchema).max(50).default([]),
  placeholder: z.string().max(200).nullable().default(null),
  rangeUnit: z.string().max(10).nullable().default(null),
  categoryName: z.string().trim().min(1).max(100).nullable().default(null),
  categoryOrder: orderSchema.default(0),
  displayOrder: orderSchema.default(0),
})
  .strict()
  .transform((field) => {
    if (typeof field.defaultValue !== 'string') return field
    if (field.type === CustomFieldType.SELECT)
      return { ...field, defaultValue: field.defaultValue.trim() }
    if (field.type !== CustomFieldType.RANGE) return field
    return { ...field, defaultValue: normalizeRangeDefault(field.defaultValue) }
  })
  .superRefine(validateCustomFieldAttributes)

const fieldsSchema = z
  .array(TemplateFieldSchema)
  .min(1, 'Add at least one setting.')
  .max(50)
  .superRefine((fields, ctx) => {
    const names = new Set<string>()
    fields.forEach((field, index) => {
      if (names.has(field.name))
        ctx.addIssue({
          code: 'custom',
          path: [index, 'name'],
          message: 'Another setting of this template has this name.',
        })
      names.add(field.name)
    })
  })
export const TEMPLATE_NAME_MAX_LENGTH = 100
const templateNameSchema = z.string().trim().min(1, 'Enter a name.').max(TEMPLATE_NAME_MAX_LENGTH)
const descriptionSchema = z.string().trim().max(500).nullable()

export const CreateCustomFieldTemplateSchema = z
  .object({
    name: templateNameSchema,
    description: descriptionSchema.optional(),
    fields: fieldsSchema,
  })
  .strict()

export const UpdateCustomFieldTemplateSchema = z
  .object({
    id: z.uuid(),
    name: templateNameSchema.optional(),
    description: descriptionSchema.optional(),
    fields: fieldsSchema.optional(),
  })
  .strict()

export const GetCustomFieldTemplateByIdSchema = z.object({
  id: z.uuid('Invalid template ID'),
})

export const DeleteCustomFieldTemplateSchema = z.object({
  id: z.uuid('Invalid template ID'),
})

export const ApplyCustomFieldTemplateSchema = z.object({
  emulatorId: z.uuid('Invalid emulator ID'),
  templateIds: z
    .array(z.uuid('Invalid template ID'))
    .min(1, 'At least one template must be selected')
    .max(10, 'Maximum 10 templates can be applied at once')
    .refine((ids) => new Set(ids).size === ids.length, 'Select each template only once.'),
})
