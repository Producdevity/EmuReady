import { z } from 'zod'
import { CustomFieldType } from '@orm'
import {
  CustomFieldAttributesSchema,
  CustomFieldLabelSchema,
  CustomFieldNameSchema,
  validateCustomFieldAttributes,
} from '../../shared/custom-field-attributes.schemas'

const FieldInputSchema = CustomFieldAttributesSchema.extend({
  name: CustomFieldNameSchema,
  label: CustomFieldLabelSchema,
  categoryId: z.string().uuid().nullable(),
}).strict()

export const CustomFieldInputSchema = FieldInputSchema.superRefine(validateCustomFieldAttributes)

export const CreateCustomFieldSchema = FieldInputSchema.extend({
  emulatorId: z.string().uuid(),
}).superRefine(validateCustomFieldAttributes)

export const UpdateCustomFieldSchema = FieldInputSchema.extend({
  id: z.string().uuid(),
}).superRefine(validateCustomFieldAttributes)

export const DeleteCustomFieldSchema = z.object({ id: z.string().uuid() }).strict()

export const ReorderCustomFieldsSchema = z
  .object({
    emulatorId: z.string().uuid(),
    categoryId: z.string().uuid().nullable(),
    fieldIds: z
      .array(z.string().uuid())
      .min(1)
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length, 'Field IDs must be unique.'),
  })
  .strict()

export const CustomFieldOutputSchema = z.object({
  id: z.string(),
  emulatorId: z.string(),
  categoryId: z.string().nullable(),
  name: z.string(),
  label: z.string(),
  type: z.nativeEnum(CustomFieldType),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
  defaultValue: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  placeholder: z.string().nullable(),
  rangeMin: z.number().nullable(),
  rangeMax: z.number().nullable(),
  rangeUnit: z.string().nullable(),
  rangeDecimals: z.number().nullable(),
  isRequired: z.boolean(),
  displayOrder: z.number(),
  categoryOrder: z.number(),
  emulator: z.object({ name: z.string() }),
  category: z.object({ id: z.string(), name: z.string(), displayOrder: z.number() }).nullable(),
})

export type CustomFieldInput = z.output<typeof FieldInputSchema>
export type CreateCustomField = z.output<typeof CreateCustomFieldSchema>
export type UpdateCustomField = z.output<typeof UpdateCustomFieldSchema>
export type ReorderCustomFields = z.output<typeof ReorderCustomFieldsSchema>
export type CustomFieldOutput = z.output<typeof CustomFieldOutputSchema>
