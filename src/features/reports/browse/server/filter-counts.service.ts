import { type z } from 'zod'
import {
  type GetHandheldFilterCountsSchema,
  type GetPcFilterCountsSchema,
  type HandheldFilterCountsSchema,
  type PcFilterCountsSchema,
} from '@/features/reports/browse/shared/filter-counts.schemas'
import {
  HandheldFiltersSchema,
  PcFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { type FilterOptionsService } from './filter-options.service'

/** The reports behind every option of every filter at once, for clients that know the options. */
export class FilterCountsService {
  constructor(private readonly options: Pick<FilterOptionsService, 'ratings' | 'chipRatings'>) {}

  async handheld(
    input: z.output<typeof GetHandheldFilterCountsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof HandheldFilterCountsSchema>> {
    const filters = HandheldFiltersSchema.parse({ type: 'handheld', ...input })
    const [systems, emulators, [devices, socs]] = await Promise.all([
      this.options.ratings(filters, 'systemIds', viewer),
      this.options.ratings(filters, 'emulatorIds', viewer),
      this.options
        .ratings(filters, 'deviceIds', viewer)
        .then(async (ratings) => [ratings, await this.options.chipRatings(ratings)] as const),
    ])
    return {
      systems: Object.fromEntries(systems),
      emulators: Object.fromEntries(emulators),
      devices: Object.fromEntries(devices),
      socs: Object.fromEntries(socs),
    }
  }

  async pc(
    { osList, ...input }: z.output<typeof GetPcFilterCountsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof PcFilterCountsSchema>> {
    const filters = PcFiltersSchema.parse({ type: 'pc', os: osList, ...input })
    const [systems, emulators, gpus, cpus, os] = await Promise.all([
      this.options.ratings(filters, 'systemIds', viewer),
      this.options.ratings(filters, 'emulatorIds', viewer),
      this.options.ratings(filters, 'gpuIds', viewer),
      this.options.ratings(filters, 'cpuIds', viewer),
      this.options.ratings(filters, 'os', viewer),
    ])
    return {
      systems: Object.fromEntries(systems),
      emulators: Object.fromEntries(emulators),
      gpus: Object.fromEntries([...gpus].filter(([id]) => id !== INTEGRATED_GRAPHICS_ID)),
      cpus: Object.fromEntries(cpus),
      os: Object.fromEntries(os),
    }
  }
}
