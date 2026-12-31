import * as z from 'zod'
import { ReportCountSchema } from '@/features/reports/shared/rated-hardware.schemas'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts.schemas'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'

export const DEVICES_PER_PAGE = 24

const NamedSchema = z.object({ id: z.string(), name: z.string() })
const LinkedSchema = NamedSchema.extend({
  address: z.string().describe('The last part of the page address'),
})
const RatedSchema = z.object({ ratings: RatingCountsSchema })

const LinkedEmulatorSchema = LinkedSchema.extend({ logo: z.string().nullable() })
const EmulatorResultSchema = RatedSchema.extend({ emulatorId: z.string() })
const GameCoverSchema = z.object({
  id: z.string(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
})
const SystemRankingSchema = z.object({
  results: z.array(EmulatorResultSchema).describe('The best results first'),
  bestGames: z
    .array(GameCoverSchema)
    .describe('Games that run well with the first emulator, for a long ranking'),
})

export const GetEmulatorListSchema = z.object({ deviceId: z.uuid().optional() }).prefault({})

export const EmulatorListSchema = z.object({
  emulators: z
    .array(
      LinkedEmulatorSchema.extend({
        systemIds: z.array(z.string()),
        _count: z.object({ listings: ReportCountSchema, pcListings: ReportCountSchema }),
        reportCount: ReportCountSchema,
      }),
    )
    .describe('By name'),
  systems: z
    .array(
      NamedSchema.extend({
        key: z.string().nullable(),
        reportCount: ReportCountSchema,
        allDevices: SystemRankingSchema,
        onDevice: SystemRankingSchema.describe('The same for the chosen device'),
      }),
    )
    .describe('The most reported system first'),
})

const RankedEmulatorSchema = RatedSchema.extend({
  emulator: LinkedEmulatorSchema,
  place: z.number().int().positive(),
})
const RatedDeviceSchema = LinkedSchema.extend(RatedSchema.shape).extend({
  chip: z.string().nullable(),
})

export const GetEmulatorResultsSchema = z.object({
  emulatorId: z.uuid(),
  deviceId: z.uuid().optional(),
})

export const EmulatorResultsSchema = z.object({
  ratings: RatingCountsSchema,
  pcReportCount: ReportCountSchema,
  onDevice: RatedDeviceSchema.nullable().describe('Null without a report on the chosen device'),
  devices: z.array(RatedDeviceSchema).describe('The best results first'),
  chips: z.array(LinkedSchema.extend(RatedSchema.shape)).describe('The best results first'),
  alternatives: z
    .array(
      z.object({
        system: NamedSchema,
        emulatorCount: z.number().int(),
        allDevices: z.array(RankedEmulatorSchema),
        onDevice: z.array(RankedEmulatorSchema),
      }),
    )
    .describe('The emulators of the same systems, this one included'),
})

const ChipSchema = LinkedSchema.extend({
  maker: z.string(),
  architecture: z.string().nullable(),
  process: z.string().nullable(),
  graphics: z.string().nullable(),
  deviceCount: z.number().int(),
  ratings: RatingCountsSchema,
})
const DeviceCardSchema = LinkedSchema.extend({
  chip: LinkedSchema.extend({ reportCount: ReportCountSchema }).nullable(),
  ratings: RatingCountsSchema,
})
const DeviceGroupSchema = LinkedSchema.extend({
  deviceCount: z.number().int(),
  reportCount: ReportCountSchema,
})

export const DeviceGrouping = z.enum(['brand', 'chip'])
export type DeviceGrouping = z.output<typeof DeviceGrouping>

export const GetDeviceGroupsSchema = z.object({ by: DeviceGrouping.default('brand') }).prefault({})

export const DeviceGroupsSchema = z.object({
  deviceCount: z.number().int(),
  ratedDeviceCount: z.number().int(),
  brandCount: z.number().int(),
  groups: z.array(DeviceGroupSchema).describe('The most reported first'),
})

export const GetDeviceListSchema = z
  .object({
    search: z.string().optional(),
    brand: z.string().optional().describe('The address of a brand'),
    chip: z.string().optional().describe('The address of a chip'),
    order: z.enum(['reports', 'name']).default('reports'),
    page: z.number().int().min(1).default(1),
  })
  .superRefine((input, context) =>
    refinePaginationOffset({ page: input.page, limit: DEVICES_PER_PAGE }, context),
  )
  .prefault({})

export const DeviceListSchema = z.object({
  devices: z.array(DeviceCardSchema),
  reportCount: ReportCountSchema,
  brand: DeviceGroupSchema.nullable(),
  chip: ChipSchema.nullable(),
  pagination: PaginationResultSchema,
})

const DeviceSystemSchema = NamedSchema.extend({
  ratings: RatingCountsSchema,
  best: RatedSchema.extend({ emulator: LinkedEmulatorSchema }),
})
const DeviceScopeSchema = RatedSchema.extend({
  systems: z.array(DeviceSystemSchema).describe('The most reported system first'),
  otherSystems: z.array(NamedSchema).describe('Systems with reports on other devices only'),
})

export const GetDeviceResultsSchema = z.object({
  device: z.string().min(1).describe('The ID or the address of a device'),
})

export const DeviceResultsSchema = LinkedSchema.extend({
  modelName: z.string(),
  brand: LinkedSchema,
  chip: ChipSchema.nullable(),
  own: DeviceScopeSchema,
  sameChip: DeviceScopeSchema.nullable().describe('Every device with this chip, this one included'),
  sameChipDevices: z.array(DeviceCardSchema).describe('Without this device'),
})

export type EmulatorList = z.output<typeof EmulatorListSchema>
export type EmulatorResults = z.output<typeof EmulatorResultsSchema>
export type EmulatorResultsInput = z.output<typeof GetEmulatorResultsSchema>
export type DeviceGroups = z.output<typeof DeviceGroupsSchema>
export type DeviceList = z.output<typeof DeviceListSchema>
export type DeviceListInput = z.output<typeof GetDeviceListSchema>
export type DeviceResults = z.output<typeof DeviceResultsSchema>
