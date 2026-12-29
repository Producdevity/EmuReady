import * as z from 'zod'
import { JsonValueSchema, SignedInt32Schema } from '@/schemas/common'
import { PcOs } from '@orm'

export const ReportAnswersSchema = z.array(
  z.object({ customFieldDefinitionId: z.uuid(), value: JsonValueSchema.optional() }),
)

export const ReportResultFields = {
  performanceId: SignedInt32Schema,
  notes: z.string().max(5000).nullish(),
  customFieldValues: ReportAnswersSchema.nullish(),
}

export const HandheldHardwareFields = { deviceId: z.uuid() }

export const PcSystemFields = {
  memorySize: z.number().int().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
}

export const PcHardwareFields = {
  cpuId: z.uuid(),
  /** No GPU means integrated graphics. */
  gpuId: z.uuid().nullish(),
  ...PcSystemFields,
}

const MEMORY_MESSAGE = 'Enter the memory in GB, from 1 to 256'

/** A number input holds text while the reporter types. */
export const PcMemoryFieldSchema = z.coerce
  .number<number>()
  .int()
  .min(1, MEMORY_MESSAGE)
  .max(256, MEMORY_MESSAGE)
