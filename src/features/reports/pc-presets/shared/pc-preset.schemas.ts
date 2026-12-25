import * as z from 'zod'
import { PcHardwareFields } from '@/features/reports/shared/report-input.schemas'
import { PcHardwareSchema } from '@/features/reports/shared/report-parts.schemas'
import { PcOs } from '@orm'

export const GetPcPresetsSchema = z.object({ userId: z.uuid().optional() })

export const CreatePcPresetSchema = z.object({
  name: z.string().min(1).max(50),
  ...PcHardwareFields,
})

/** Null clears the GPU, leaving it out keeps it. */
export const UpdatePcPresetSchema = CreatePcPresetSchema.extend({ id: z.uuid() })

export const DeletePcPresetSchema = z.object({ id: z.uuid() })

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
