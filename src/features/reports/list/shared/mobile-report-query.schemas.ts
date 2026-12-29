import { z } from 'zod'
import {
  HANDHELD_REPORT_SORT_FIELDS,
  PC_REPORT_SORT_FIELDS,
} from '@/features/reports/list/shared/report-list-query.schemas'
import { SignedInt32Schema, SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { PcOs, Prisma } from '@orm'

const PAGE_SIZE = { default: 20, max: 50 } as const
const MAX_SEARCH_LENGTH = 100
const MAX_FILTER_VALUES = 500

const IdsSchema = z.array(z.uuid()).max(MAX_FILTER_VALUES).optional()

const PerformanceIdSchema = z.union([
  SignedInt32Schema,
  z
    .string()
    .transform(Number)
    .refine((value) => SignedInt32Schema.safeParse(value).success, {
      error: 'Performance ID must be a signed 32-bit integer',
    }),
])

const FilterFields = {
  search: z
    .string()
    .trim()
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .describe('Words to find in the game, emulator, hardware or notes'),
  systemIds: IdsSchema.describe('Filter by system IDs'),
  emulatorIds: IdsSchema.describe('Filter by emulator IDs'),
}

const HandheldFilterFields = {
  ...FilterFields,
  deviceIds: IdsSchema.describe('Filter by device IDs'),
  socIds: IdsSchema.describe('Filter by SoC IDs'),
}

const PcFilterFields = {
  ...FilterFields,
  cpuIds: IdsSchema.describe('Filter by CPU IDs'),
  gpuIds: IdsSchema.describe('Filter by GPU IDs'),
  osList: z
    .array(z.enum(PcOs))
    .max(MAX_FILTER_VALUES)
    .optional()
    .describe('Filter by operating systems'),
}

const ListFields = {
  page: z
    .number()
    .int()
    .min(1)
    .default(1)
    .nullable()
    .transform((value) => value ?? 1)
    .describe('Page number for pagination'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(PAGE_SIZE.max)
    .default(PAGE_SIZE.default)
    .describe('Number of results per page (1-50)'),
  gameIds: IdsSchema.describe('Filter by game IDs'),
  performanceIds: z
    .array(PerformanceIdSchema)
    .max(MAX_FILTER_VALUES)
    .optional()
    .describe('Filter by performance IDs as integers or numeric strings'),
  sortDirection: SortDirectionSchema.default(Prisma.SortOrder.desc),
}

const SETTINGS_DESCRIPTION =
  'Whether to return customFieldValues, which make the response much larger. byId always returns them'

export const GetMobileHandheldReportsSchema = z
  .object({
    ...ListFields,
    ...HandheldFilterFields,
    sortField: z.enum(HANDHELD_REPORT_SORT_FIELDS).default('createdAt'),
    includeCustomFieldValues: z.boolean().default(true).describe(SETTINGS_DESCRIPTION),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})
  .describe('Get handheld reports with optional filters and pagination')

export const GetMobilePcReportsSchema = z
  .object({
    ...ListFields,
    ...PcFilterFields,
    gameId: z.uuid().optional().describe('Use gameIds instead; installed apps still send this'),
    sortField: z.enum(PC_REPORT_SORT_FIELDS).default('createdAt'),
    includeCustomFieldValues: z.boolean().default(false).describe(SETTINGS_DESCRIPTION),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})
  .describe('Get PC reports with optional filters and pagination')

export const GetHandheldFilterCountsSchema = z.object(HandheldFilterFields).prefault({})
export const GetPcFilterCountsSchema = z.object(PcFilterFields).prefault({})
