import * as z from 'zod'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import {
  createCustomFieldValuesSchema,
  type CustomFieldDefinitionWithOptions,
} from '@/utils/custom-field-validation'
import { CreateHandheldReportSchema, CreatePcReportSchema } from './report-create.schemas'

const REPORT_FIELDS = {
  gameId: z.string().min(1, 'Choose a game'),
  emulatorId: z.string().min(1, 'Choose an emulator'),
  performanceId: z
    .number({ error: 'The report needs a rating' })
    .int()
    .min(1, 'The report needs a rating'),
  customFieldValues: createCustomFieldValuesSchema([]),
}

const HandheldFormSchema = CreateHandheldReportSchema.extend({
  ...REPORT_FIELDS,
  deviceId: z.string().min(1, 'Choose a device'),
})

const PcFormSchema = CreatePcReportSchema.extend({
  ...REPORT_FIELDS,
  cpuId: z.string().min(1, 'Choose a processor'),
  memorySize: PcMemoryFieldSchema,
  osVersion: z.string().min(1, 'Enter the version of the operating system'),
})

/** One form holds the hardware of both kinds; the schema of the kind picks its own. */
export type ReportFormValues = z.input<typeof HandheldFormSchema> & z.input<typeof PcFormSchema>

export type NewHandheldReport = z.output<typeof HandheldFormSchema>
export type NewPcReport = z.output<typeof PcFormSchema>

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
