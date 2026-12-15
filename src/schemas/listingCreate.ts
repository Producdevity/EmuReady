import { z } from 'zod'
import { JsonValueSchema, SignedInt32Schema } from '@/schemas/common'
import { PcOs } from '@orm'

export const CreateListingBaseSchema = z.object({
  gameId: z.uuid(),
  deviceId: z.uuid(),
  emulatorId: z.uuid(),
  performanceId: SignedInt32Schema,
  notes: z.string().max(5000).nullable().optional(),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema,
      }),
    )
    .nullable()
    .optional(),
})

export const CreatePcListingBaseSchema = z.object({
  gameId: z.uuid(),
  cpuId: z.uuid(),
  gpuId: z.uuid().optional(),
  emulatorId: z.uuid(),
  performanceId: SignedInt32Schema,
  memorySize: z.number().int().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
  notes: z.string().max(5000).optional(),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema.optional(),
      }),
    )
    .optional(),
})
