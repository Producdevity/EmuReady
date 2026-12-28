import { z } from 'zod'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import {
  createCustomFieldValuesSchema,
  type CustomFieldDefinitionWithOptions,
} from '@/utils/custom-field-validation'
import { CreateHandheldReportSchema, CreatePcReportSchema } from './report-create.schemas'

const REPORT_FIELDS = {
  gameId: z.string().min(1, 'Game is required'),
  emulatorId: z.string().min(1, 'Emulator is required'),
  performanceId: z
    .number({ error: 'Performance rating is required' })
    .int()
    .min(1, 'Performance rating is required'),
  customFieldValues: createCustomFieldValuesSchema([]),
}

const HandheldFormSchema = CreateHandheldReportSchema.extend({
  ...REPORT_FIELDS,
  deviceId: z.string().min(1, 'Device is required'),
})

const PcFormSchema = CreatePcReportSchema.extend({
  ...REPORT_FIELDS,
  cpuId: z.string().min(1, 'CPU is required'),
  memorySize: PcMemoryFieldSchema,
  osVersion: z.string().min(1, 'OS version is required'),
})

/** One form holds the hardware of both kinds; the schema of the kind picks its own. */
export type ReportFormValues = z.input<typeof HandheldFormSchema> & z.input<typeof PcFormSchema>

export function handheldReportFormSchema(settings: CustomFieldDefinitionWithOptions[]) {
  return z.preprocess(
    (values: ReportFormValues) => values,
    HandheldFormSchema.extend({ customFieldValues: createCustomFieldValuesSchema(settings) }),
  )
}

export function pcReportFormSchema(settings: CustomFieldDefinitionWithOptions[]) {
  return z.preprocess(
    (values: ReportFormValues) => values,
    PcFormSchema.extend({ customFieldValues: createCustomFieldValuesSchema(settings) }),
  )
}
