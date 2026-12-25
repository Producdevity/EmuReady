import { z } from 'zod'
import { SignedInt32Schema } from '@/schemas/common'
import { PaginationResultSchema } from '@/schemas/pagination'
import { PcOs } from '@orm'

const GAME_REPORT_LIST_PAGE_SIZE = { default: 20, max: 50 } as const

const GAME_REPORT_SORTS = ['newest', 'successRate', 'performance'] as const
export const GameReportSortSchema = z.enum(GAME_REPORT_SORTS)
export type GameReportSort = z.output<typeof GameReportSortSchema>

const IdsSchema = z.array(z.uuid()).max(100).default([])

export const INTEGRATED_GRAPHICS_ID = 'integrated'
export const GpuFilterIdsSchema = z
  .array(z.union([z.uuid(), z.literal(INTEGRATED_GRAPHICS_ID)]))
  .max(100)

const GameReportListInputSchema = z.object({
  gameId: z.uuid(),
  page: z.number().int().positive().max(10_000).default(1),
  limit: z
    .number()
    .int()
    .min(1)
    .max(GAME_REPORT_LIST_PAGE_SIZE.max)
    .default(GAME_REPORT_LIST_PAGE_SIZE.default),
  sort: GameReportSortSchema.default('newest'),
  emulatorIds: IdsSchema,
  performanceIds: z.array(SignedInt32Schema).max(20).default([]),
})

export const GetGameHandheldReportsSchema = GameReportListInputSchema.extend({
  deviceIds: IdsSchema,
})

export const GetGamePcReportsSchema = GameReportListInputSchema.extend({
  cpuIds: IdsSchema,
  gpuIds: GpuFilterIdsSchema.default([]),
  osList: z.array(z.enum(PcOs)).max(Object.keys(PcOs).length).default([]),
})

export const GetGameReportFacetsSchema = z.object({ gameId: z.uuid() })

const BrandedHardwareSchema = z.object({
  id: z.uuid(),
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

const EmulatorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  logo: z.string().nullable(),
})

const PerformanceSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  rank: z.number().int(),
  description: z.string().nullable(),
})

const GameReportRowSchema = z.object({
  id: z.uuid(),
  createdAt: z.date(),
  emulator: EmulatorSchema,
  performance: PerformanceSchema,
  author: z.object({ id: z.uuid(), name: z.string().nullable(), isBanned: z.boolean() }).nullable(),
  isVerifiedDeveloper: z.boolean(),
  successRate: z.number().min(0).max(1),
  voteCount: z.number().int().min(0),
  upVotes: z.number().int().min(0),
  commentCount: z.number().int().min(0),
})

const GameHandheldReportSchema = GameReportRowSchema.extend({
  device: BrandedHardwareSchema.extend({ soc: z.object({ name: z.string() }).nullable() }),
})

const GamePcReportSchema = GameReportRowSchema.extend({
  cpu: BrandedHardwareSchema,
  gpu: BrandedHardwareSchema.nullable(),
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
})

export const GameHandheldReportsPageSchema = z.object({
  items: z.array(GameHandheldReportSchema),
  pagination: PaginationResultSchema,
})

export const GamePcReportsPageSchema = z.object({
  items: z.array(GamePcReportSchema),
  pagination: PaginationResultSchema,
})

const CountSchema = z.number().int().positive()

const EmulatorFacetSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  count: CountSchema,
})

const PerformanceFacetSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  rank: z.number().int(),
  count: CountSchema,
})

const HardwareFacetSchema = BrandedHardwareSchema.extend({ count: CountSchema })

export const GameReportFacetsSchema = z.object({
  handheld: z.object({
    total: z.number().int().min(0),
    devices: z.array(
      HardwareFacetSchema.extend({
        soc: z.object({ id: z.uuid(), name: z.string() }).nullable(),
      }),
    ),
    emulators: z.array(EmulatorFacetSchema),
    performance: z.array(PerformanceFacetSchema),
  }),
  pc: z.object({
    total: z.number().int().min(0),
    cpus: z.array(HardwareFacetSchema),
    gpus: z.array(HardwareFacetSchema),
    integratedGraphicsCount: z.number().int().min(0),
    os: z.array(z.object({ os: z.enum(PcOs), count: CountSchema })),
    emulators: z.array(EmulatorFacetSchema),
    performance: z.array(PerformanceFacetSchema),
  }),
})

export type GameReportRow = z.output<typeof GameReportRowSchema>
export type GameReportFacets = z.output<typeof GameReportFacetsSchema>
