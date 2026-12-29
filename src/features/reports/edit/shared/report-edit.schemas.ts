import * as z from 'zod'
import { PcSystemFields, ReportResultFields } from '@/features/reports/shared/report-input.schemas'
import {
  PcHardwareSchema,
  ReportDeviceSchema,
  StoredJsonSchema,
} from '@/features/reports/shared/report-parts.schemas'
import { JsonValueSchema } from '@/schemas/common'
import { CustomFieldType, PcOs } from '@orm'

export const ReportEditAccessSchema = z.discriminatedUnion('canEdit', [
  z.object({
    canEdit: z.literal(true),
    grant: z.enum(['moderator', 'pending', 'edit-window']),
    remainingMinutes: z.number().int().nonnegative().nullable(),
  }),
  z.object({
    canEdit: z.literal(false),
    refusal: z.enum(['not-owner', 'rejected', 'window-closed']),
  }),
])

export const UpdateHandheldReportSchema = z.object({ id: z.uuid(), ...ReportResultFields })

export const UpdatePcReportSchema = UpdateHandheldReportSchema.extend(PcSystemFields)

export const UpdatedReportSchema = z.object({ id: z.uuid() })

const EditFormFieldSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  label: z.string(),
  type: z.enum(CustomFieldType),
  options: StoredJsonSchema,
  defaultValue: StoredJsonSchema,
  placeholder: z.string().nullable(),
  isRequired: z.boolean(),
  rangeMin: z.number().nullable(),
  rangeMax: z.number().nullable(),
  rangeDecimals: z.number().int().nullable(),
  rangeUnit: z.string().nullable(),
  categoryId: z.uuid().nullable(),
  categoryOrder: z.number().int(),
  displayOrder: z.number().int(),
  category: z.object({ id: z.uuid(), name: z.string(), displayOrder: z.number().int() }).nullable(),
})

const ReportEditFormFields = {
  id: z.uuid(),
  authorId: z.uuid().nullable(),
  performanceId: z.number().int(),
  notes: z.string().nullable(),
  game: z.object({
    id: z.uuid(),
    title: z.string(),
    system: z.object({ id: z.uuid(), name: z.string() }),
  }),
  emulator: z.object({
    id: z.uuid(),
    name: z.string(),
    customFieldDefinitions: z.array(EditFormFieldSchema),
  }),
  customFieldValues: z.array(
    z.object({
      id: z.uuid(),
      value: JsonValueSchema,
      customFieldDefinition: z.object({ id: z.uuid(), type: z.enum(CustomFieldType) }),
    }),
  ),
}

export const HandheldReportEditFormSchema = z.object({
  ...ReportEditFormFields,
  device: ReportDeviceSchema,
})

export const PcReportEditFormSchema = z.object({
  ...ReportEditFormFields,
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
})

export type ReportEditAccess = z.output<typeof ReportEditAccessSchema>
