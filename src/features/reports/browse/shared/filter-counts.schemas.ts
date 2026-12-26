import * as z from 'zod'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts.schemas'
import { PcOs } from '@orm'
import { FilterIdsSchema, HandheldFiltersSchema, PcFiltersSchema } from './report-filters.schemas'

const OptionCountsSchema = z
  .record(z.uuid(), RatingCountsSchema)
  .describe('Approved reports per rating by option ID, the best rating first; a missing ID means 0')

export const GetHandheldFilterCountsSchema = HandheldFiltersSchema.pick({
  search: true,
  systemIds: true,
  emulatorIds: true,
  deviceIds: true,
  socIds: true,
}).prefault({})

export const HandheldFilterCountsSchema = z.object({
  systems: OptionCountsSchema,
  emulators: OptionCountsSchema,
  devices: OptionCountsSchema,
  socs: OptionCountsSchema,
})

export const GetPcFilterCountsSchema = PcFiltersSchema.pick({
  search: true,
  systemIds: true,
  emulatorIds: true,
  cpuIds: true,
})
  .extend({ gpuIds: FilterIdsSchema, osList: PcFiltersSchema.shape.os })
  .prefault({})

export const PcFilterCountsSchema = z.object({
  systems: OptionCountsSchema,
  emulators: OptionCountsSchema,
  gpus: OptionCountsSchema.describe(
    'As the others, without the reports that have no graphics card',
  ),
  cpus: OptionCountsSchema,
  os: z.partialRecord(z.enum(PcOs), RatingCountsSchema),
})

export const GetGameFilterCountsSchema = z
  .object({
    deviceId: z.uuid().optional().describe('Rate games by the reports on this device only'),
    search: HandheldFiltersSchema.shape.search.describe(
      'Count games with these words in the title',
    ),
  })
  .prefault({})

export const GameFilterCountsSchema = z.object({
  systems: z
    .record(
      z.uuid(),
      z.object({
        total: z.number().int().positive().describe('All games, also those without reports'),
        ratings: RatingCountsSchema.describe(
          'Games per rating that most of their reports give, the best rating first',
        ),
      }),
    )
    .describe('By system ID; a missing ID means 0 games'),
})
