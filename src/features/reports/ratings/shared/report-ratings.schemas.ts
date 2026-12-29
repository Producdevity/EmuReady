import * as z from 'zod'
import {
  HardwareScopeSchema,
  RatedEmulatorSchema,
  RatingSchema,
  RatingShareSchema,
  ReportCountSchema,
} from '@/features/reports/shared/rated-hardware.schemas'

export const GetReportRatingsSchema = z
  .object({
    gameId: z.uuid().optional(),
    deviceId: z.uuid().optional(),
    socId: z.uuid().optional(),
    emulatorId: z.uuid().optional(),
  })
  .prefault({})

export const GetPcReportRatingsSchema = z.union([
  z.object({ gpuId: z.uuid() }),
  z.object({ cpuId: z.uuid() }),
])

export const ReportRatingsSchema = z.array(
  z.object({
    rank: z.number().int(),
    label: z.string(),
    count: z.number().int(),
    newestAt: z.date().nullable().describe('When the newest report with this rating was added'),
  }),
)

export type ReportRatingFilters = z.output<typeof GetReportRatingsSchema>
export type PcReportRatingFilters = z.output<typeof GetPcReportRatingsSchema>
export type ReportRatings = z.output<typeof ReportRatingsSchema>

export const GetWellRatedGamesSchema = z
  .object({
    outcome: z
      .enum(['well', 'problems'])
      .default('well')
      .describe('Games with problems come from the given hardware only'),
    deviceId: z.uuid().optional(),
    socId: z.uuid().optional().describe('Has no effect next to a device'),
    emulatorId: z.uuid().optional(),
    systemId: z.uuid().optional(),
    limit: z.number().int().min(1).max(20).default(7),
  })
  .prefault({})

export const WellRatedGamesSchema = z.object({
  scope: HardwareScopeSchema,
  hardwareName: z.string().nullable().describe('The device or chip of the scope'),
  games: z.array(
    z.object({
      game: z.object({
        id: z.uuid(),
        title: z.string(),
        imageUrl: z.string().nullable(),
        boxartUrl: z.string().nullable(),
        bannerUrl: z.string().nullable(),
        system: z.object({ id: z.uuid(), name: z.string(), key: z.string().nullable() }),
      }),
      rating: RatingSchema,
      reportCount: ReportCountSchema,
    }),
  ),
})

export const GetDeviceSystemsSchema = z.object({ deviceId: z.uuid() })

export const DeviceSystemsSchema = z.array(
  RatingShareSchema.extend({
    id: z.uuid(),
    name: z.string(),
    bestEmulator: RatedEmulatorSchema.nullable(),
  }),
)

export const GetEmulatorSettingsSchema = z.object({ emulatorId: z.uuid() })

export const EmulatorSettingsSchema = z.object({
  reportCount: ReportCountSchema.describe('Reports that say Great or better'),
  settings: z.array(
    z.object({
      id: z.uuid(),
      label: z.string(),
      value: z.string(),
      count: ReportCountSchema.describe('Reports with this value'),
      total: ReportCountSchema.describe('Reports that answer this setting'),
    }),
  ),
})

export type WellRatedGamesInput = z.output<typeof GetWellRatedGamesSchema>
export type WellRatedGames = z.output<typeof WellRatedGamesSchema>
export type DeviceSystems = z.output<typeof DeviceSystemsSchema>
export type EmulatorSettings = z.output<typeof EmulatorSettingsSchema>
