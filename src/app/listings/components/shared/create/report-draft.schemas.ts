import * as z from 'zod'
import { ReportAnswersSchema } from '@/features/reports/shared/report-input.schemas'
import { ApprovalStatus, PcOs } from '@orm'
import { DEFAULT_PC_HARDWARE } from './pc-hardware'

const NamedSchema = z.object({ id: z.string(), name: z.string() })
const PcPartSchema = NamedSchema.extend({ badgeName: z.string().optional() }).nullable()

export const ReportDraftSchema = z
  .object({
    savedAt: z.coerce.date(),
    linkKey: z.string().nullish(),
    game: z
      .object({
        id: z.string(),
        title: z.string(),
        status: z.enum(ApprovalStatus),
        system: NamedSchema,
        imageUrl: z.string().nullish(),
        boxartUrl: z.string().nullish(),
      })
      .nullable(),
    emulator: NamedSchema.extend({
      logo: z.string().nullable(),
      systems: z.array(NamedSchema),
    }).nullable(),
    device: z
      .object({
        id: z.string(),
        modelName: z.string(),
        brand: NamedSchema,
        soc: NamedSchema.extend({ manufacturer: z.string().optional() }).nullable(),
      })
      .nullable(),
    pcParts: z.object({ cpu: PcPartSchema, gpu: PcPartSchema }),
    values: z.object({
      gameId: z.string(),
      emulatorId: z.string(),
      deviceId: z.string(),
      cpuId: z.string(),
      gpuId: z.string().nullish(),
      /** The field holds text while the reporter types. */
      memorySize: z.coerce.number().catch(DEFAULT_PC_HARDWARE.memorySize),
      os: z.enum(PcOs),
      osVersion: z.string(),
      performanceId: z.number().optional(),
      notes: z.string().nullish(),
      customFieldValues: ReportAnswersSchema,
    }),
  })
  .nullable()
  .catch(null)

export type ReportDraft = NonNullable<z.output<typeof ReportDraftSchema>>
