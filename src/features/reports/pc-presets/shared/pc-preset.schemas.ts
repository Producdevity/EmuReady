import { z } from 'zod'
import { PcHardwareSchema } from '@/features/reports/shared/report-parts.schemas'
import { PcOs } from '@orm'

export const PcPresetSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  cpuId: z.uuid(),
  gpuId: z.uuid().nullable(),
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
})

export const PcPresetsSchema = z.array(PcPresetSchema)

export const DeletedPcPresetSchema = z.object({ success: z.literal(true) })
