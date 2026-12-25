import * as z from 'zod'
import { JsonValueSchema } from '@/schemas/common'
import { CustomFieldType } from '@orm'

export const GetCustomFieldDefinitionsByEmulatorSchema = z.object({
  emulatorId: z.uuid(),
})

export const CustomFieldDefinitionRecordSchema = z.object({
  id: z.string(),
  emulatorId: z.string(),
  categoryId: z.string().nullable(),
  name: z.string(),
  label: z.string(),
  type: z.enum(CustomFieldType),
  options: JsonValueSchema,
  defaultValue: JsonValueSchema,
  placeholder: z.string().nullable(),
  rangeMin: z.number().nullable(),
  rangeMax: z.number().nullable(),
  rangeUnit: z.string().nullable(),
  rangeDecimals: z.number().int().nullable(),
  isRequired: z.boolean(),
  displayOrder: z.number().int(),
  categoryOrder: z.number().int(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const MobileCustomFieldDefinitionsOutputSchema = z.array(
  CustomFieldDefinitionRecordSchema.extend({
    emulator: z.object({ id: z.string(), name: z.string() }),
    category: z
      .object({
        id: z.string(),
        emulatorId: z.string(),
        name: z.string(),
        displayOrder: z.number().int(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
      .nullable(),
  }),
)
