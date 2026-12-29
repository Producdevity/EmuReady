import { z } from 'zod'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts.schemas'
import { PcOs } from '@orm'

const CountsById = z.record(z.uuid(), RatingCountsSchema.describe('Reports per rating, best first'))

export const HandheldFilterCountsSchema = z.object({
  systems: CountsById,
  emulators: CountsById,
  devices: CountsById,
  socs: CountsById,
})

export const PcFilterCountsSchema = z.object({
  systems: CountsById,
  emulators: CountsById,
  cpus: CountsById,
  gpus: CountsById,
  os: z.partialRecord(z.enum(PcOs), RatingCountsSchema),
})
