import { z } from 'zod'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts'
import { GetListingsSchema } from '@/schemas/mobile'
import { PcOs } from '@orm'
import { GetMobilePcReportsSchema } from './pc-reports.schemas'

const handheld = GetListingsSchema.unwrap().shape
const pc = GetMobilePcReportsSchema.shape

export const GetHandheldFilterCountsSchema = z
  .object({
    search: handheld.search,
    systemIds: handheld.systemIds,
    emulatorIds: handheld.emulatorIds,
    deviceIds: handheld.deviceIds,
    socIds: handheld.socIds,
  })
  .prefault({})

export const GetPcFilterCountsSchema = z
  .object({
    search: pc.search,
    systemIds: pc.systemIds,
    emulatorIds: pc.emulatorIds,
    cpuIds: pc.cpuIds,
    gpuIds: pc.gpuIds,
    osList: pc.osList,
  })
  .prefault({})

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
