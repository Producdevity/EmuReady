import * as z from 'zod'
import { RATING_COUNT } from '@/data/ratings'
import { GpuFilterIdSchema } from '@/features/reports/shared/pc-graphics'
import { MAX_INT32 } from '@/schemas/common'
import { PcOs } from '@orm'
import { MAX_SETTING_KEY_LENGTH } from './setting-key'

export const MAX_FILTER_VALUES = 100
export const MAX_SEARCH_LENGTH = 200

export const FilterIdsSchema = z.array(z.uuid()).max(MAX_FILTER_VALUES).default([])
const MemorySchema = z.number().int().positive().max(MAX_INT32).nullable().default(null)

const SettingFilterSchema = z.object({
  fieldId: z.uuid(),
  /** Keys made by `settingKey`, so different spellings of one answer count as one value. */
  values: z.array(z.string().min(1).max(MAX_SETTING_KEY_LENGTH)).min(1).max(MAX_FILTER_VALUES),
})
export type SettingFilter = z.output<typeof SettingFilterSchema>

/** The hardware someone owns, by device or graphics card. */
export const OwnHardwareIdsSchema = z.array(GpuFilterIdSchema).max(MAX_FILTER_VALUES).default([])

const SharedFilterFields = {
  gameId: z.uuid().optional(),
  search: z.string().trim().max(MAX_SEARCH_LENGTH).default(''),
  /** Search game titles only, instead of also emulators, hardware and notes. */
  searchTitles: z.boolean().default(false),
  /** The ratings that are shown, as ranks: 1 is Perfect. None means all of them. */
  ratings: z.array(z.number().int().min(1).max(RATING_COUNT)).max(RATING_COUNT).default([]),
  systemIds: FilterIdsSchema,
  emulatorIds: FilterIdsSchema,
  settings: z.array(SettingFilterSchema).max(MAX_FILTER_VALUES).default([]),
  onlyMine: z.boolean().default(false),
}

export const HandheldFiltersSchema = z.object({
  ...SharedFilterFields,
  type: z.literal('handheld'),
  deviceIds: FilterIdsSchema,
  socIds: FilterIdsSchema,
  sameChip: z.boolean().default(false),
})

export const PcFiltersSchema = z.object({
  ...SharedFilterFields,
  type: z.literal('pc'),
  gpuIds: z.array(GpuFilterIdSchema).max(MAX_FILTER_VALUES).default([]),
  cpuIds: FilterIdsSchema,
  minMemory: MemorySchema,
  maxMemory: MemorySchema,
  os: z.array(z.enum(PcOs)).max(Object.keys(PcOs).length).default([]),
})

export const ReportFiltersSchema = z.discriminatedUnion('type', [
  HandheldFiltersSchema,
  PcFiltersSchema,
])

export type HandheldFilters = z.output<typeof HandheldFiltersSchema>
export type PcFilters = z.output<typeof PcFiltersSchema>
export type ReportFilters = z.output<typeof ReportFiltersSchema>
